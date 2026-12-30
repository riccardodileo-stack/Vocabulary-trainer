# Teaches a small open model (Qwen2.5-0.5B-Instruct or 1.5B-Instruct, Apache 2.0) to write example
# sentences like ours. Only a small set of extra weights is learnt (LoRA); runs on a normal computer,
# without a graphics card.
#   python3 train.py [steps] [big] -> adapter/ (0.5B) or adapter15/ (1.5B): the learnt weights
import json, random, sys, time
import torch
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer
from common import answer, chat, prompt

torch.set_num_threads(2); torch.manual_seed(7)
BIG = len(sys.argv) > 2 and sys.argv[2] == 'big'
BASE = 'Qwen/Qwen2.5-1.5B-Instruct' if BIG else 'Qwen/Qwen2.5-0.5B-Instruct'
STEPS = int(sys.argv[1]) if len(sys.argv) > 1 else 400
BATCH = 8
# Two examples at a time, the step every four: 8 at once need more than 6 GB (the output layer has 151,000 words)
MICRO = 2
tok = AutoTokenizer.from_pretrained(BASE)
# The big one in bfloat16 (3 GB instead of 6); the learnt weights stay in float32
model = AutoModelForCausalLM.from_pretrained(BASE, torch_dtype=torch.bfloat16 if BIG else torch.float32)
model.gradient_checkpointing_enable(); model.enable_input_require_grads()
model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, task_type='CAUSAL_LM',
                                         target_modules=['q_proj', 'k_proj', 'v_proj', 'o_proj', 'gate_proj', 'up_proj', 'down_proj']))
model.print_trainable_parameters()
data = json.load(open('data.json', encoding='utf-8'))['train']
rng = random.Random(7)
langs = ['en', 'it', 'es', 'fr', 'de']
def example():
    item = rng.choice(data); source, target = rng.sample(langs, 2)
    user = prompt(item[source], item[target], source, target, item['level'])
    full = chat(tok, user, answer(item['sentences'][source], item['sentences'][target]))
    head = len(tok(chat(tok, user))['input_ids'])
    ids = tok(full)['input_ids']
    # Only the answer is learnt, not the question
    return ids, [-100] * head + ids[head:]
opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=3e-4, weight_decay=0.0)
sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: min(1, (s + 1) / 20) * max(0.05, 1 - s / STEPS))
model.config.use_cache = False
model.train(); t0 = time.time(); avg = None
for step in range(STEPS):
    total = 0.0
    for _ in range(BATCH // MICRO):
        batch = [example() for _ in range(MICRO)]
        n = max(len(i) for i, _ in batch)
        ids = torch.tensor([i + [tok.pad_token_id] * (n - len(i)) for i, _ in batch])
        labels = torch.tensor([l + [-100] * (n - len(l)) for _, l in batch])
        mask = torch.tensor([[1] * len(i) + [0] * (n - len(i)) for i, _ in batch])
        loss = model(input_ids=ids, attention_mask=mask, labels=labels).loss / (BATCH // MICRO)
        loss.backward(); total += loss.item()
    loss = torch.tensor(total)
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0); opt.step(); sched.step(); opt.zero_grad()
    avg = loss.item() if avg is None else avg * 0.95 + loss.item() * 0.05
    if step % 10 == 0 or step == STEPS - 1:
        print(f'{step} loss {avg:.3f} {time.time() - t0:.0f}s', flush=True)
model.save_pretrained('adapter15' if BIG else 'adapter')
