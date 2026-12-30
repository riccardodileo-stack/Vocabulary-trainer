# Writes example sentences with the base model alone (few examples in the question) or with what it
# learnt (adapter/), for the test words: test-<name>.json.
#   python3 generate.py base|adapter|base15|adapter15 [pairs] [how many test words]
# ...15 = the bigger model (1.5B)
import json, sys, time
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from common import answer, chat, prompt, read

torch.set_num_threads(2); torch.manual_seed(7)
which = sys.argv[1]
BIG = which.endswith('15')
BASE = 'Qwen/Qwen2.5-1.5B-Instruct' if BIG else 'Qwen/Qwen2.5-0.5B-Instruct'
PAIRS = [tuple(p.split('-')) for p in (sys.argv[2] if len(sys.argv) > 2 else 'en-it,it-en,de-it,es-fr,fr-de').split(',')]
tok = AutoTokenizer.from_pretrained(BASE, padding_side='left')
model = AutoModelForCausalLM.from_pretrained(BASE, torch_dtype=torch.bfloat16 if BIG else torch.float32).eval()
if which.startswith('adapter'):
    from peft import PeftModel
    model = PeftModel.from_pretrained(model, which).merge_and_unload().eval()
data = json.load(open('data.json', encoding='utf-8'))
shots = data['train'][:3]
def question(item, source, target):
    user = prompt(item[source], item[target], source, target, item['level'])
    if which.startswith('adapter'):
        return chat(tok, user)
    # The base model sees three of our sentences first, as examples of what is wanted
    messages = [{'role': 'system', 'content': 'You write short, correct, friendly example sentences for a language app.'}]
    for shot in shots:
        messages += [{'role': 'user', 'content': prompt(shot[source], shot[target], source, target, shot['level'])},
                     {'role': 'assistant', 'content': answer(shot['sentences'][source], shot['sentences'][target])}]
    messages.append({'role': 'user', 'content': user})
    return tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
words = data['test'][:int(sys.argv[3])] if len(sys.argv) > 3 else data['test']
jobs = [(item, s, t) for item in words for s, t in PAIRS]
out = []; t0 = time.time()
with torch.no_grad():
    for i in range(0, len(jobs), 8):
        part = jobs[i:i + 8]
        enc = tok([question(*job) for job in part], return_tensors='pt', padding=True)
        gen = model.generate(**enc, max_new_tokens=60, do_sample=False, repetition_penalty=1.1, pad_token_id=tok.pad_token_id)
        for (item, s, t), g in zip(part, gen):
            text = tok.decode(g[enc['input_ids'].shape[1]:], skip_special_tokens=True)
            out.append({'id': item['id'], 'level': item['level'], 'source': s, 'target': t, 'word': item[s], 'meaning': item[t],
                        'answer': read(text), 'ours': [item['sentences'][s], item['sentences'][t]]})
        print(f'{len(out)}/{len(jobs)} {time.time() - t0:.0f}s', flush=True)
json.dump(out, open(f'test-{which}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
