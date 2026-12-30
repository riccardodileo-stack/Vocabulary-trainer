# What the model is asked and how its answer is read: the same for training, test and use.
import re
NAMES = {'en': 'English', 'it': 'Italian', 'es': 'Spanish', 'fr': 'French', 'de': 'German'}
LEVELS = {'A1': 'very easy', 'A2': 'easy', 'B1': 'simple', 'B2': 'everyday', 'C1': 'natural', 'C2': 'natural'}

def first(text):
    return text.split('/')[0].strip()

def prompt(word, translation, source, target, level):
    # Short on purpose: a small model learns better what it is asked every time in the same words
    return (f'Write one {LEVELS.get(level, "simple")} example sentence in {NAMES[source]} with the word "{first(word)}" '
            f'(meaning: {first(translation)}), then the same sentence in {NAMES[target]}.')

def answer(sentence, translation):
    return f'{sentence}\n{translation}'

def read(text):
    lines = [line.strip() for line in text.strip().split('\n') if line.strip()]
    return (lines[0], lines[1]) if len(lines) >= 2 else None

def chat(tok, user, reply=None):
    messages = [{'role': 'system', 'content': 'You write short, correct, friendly example sentences for a language app.'},
                {'role': 'user', 'content': user}]
    text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    return text if reply is None else text + reply + tok.eos_token
