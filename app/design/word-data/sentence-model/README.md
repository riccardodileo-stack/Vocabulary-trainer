# Modello che scrive frasi di esempio

Un modello linguistico piccolo, addestrato da noi, che dato una parola e il suo significato scrive una
frase d'esempio e la sua traduzione. Gira sul nostro computer, senza servizi esterni: le frasi si
generano una volta, si controllano e poi si caricano sul server come le altre.

- **Modelli di partenza**: [Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct)
  (il migliore) e [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct), di Alibaba,
  licenza Apache 2.0: uso commerciale permesso, va citato. Girano su un portatile senza scheda video.
- **Addestramento**: LoRA (si allenano 18 milioni di parametri in più, l'1,2%, per l'1.5B) sulle nostre
  1204 parole della lista integrata, ognuna con la frase nelle 5 lingue (`bank_examples`): 1084 parole
  per imparare, 120 tenute da parte per il test. Ogni esempio è una coppia di lingue a caso tra le 20.

## File

| File | Cosa fa |
|---|---|
| `data.py` | Legge le frasi dalle migrazioni del server (`bank_examples`) e scrive `data.json` |
| `common.py` | Come si fa la domanda al modello e come si legge la risposta (uguale per addestramento e uso) |
| `train.py` | Addestra e salva `adapter/` (0.5B) o `adapter15/` (1.5B, con `big`); non stanno nel repository: si rifanno in 1-1,5 ore |
| `generate.py` | Scrive le frasi delle 120 parole di test, con il modello di base (`base`) o addestrato (`adapter`) |
| `score.py` | Controlla le frasi: c'è la parola, c'è la traduzione, lunghezza, punteggiatura, lingua giusta, nessuna parola vietata |

## Come si usa

```sh
pip install torch transformers peft
python3 data.py                    # data.json
python3 train.py 200 big           # 1.5B: ~1h15 su 2 core, 4,5 GB di memoria (0.5B: train.py 240)
python3 generate.py adapter15      # test-adapter15.json, ~10 minuti (base, base15, adapter: gli altri)
python3 score.py test-base.json test-adapter.json test-adapter15.json --freq <cartella con en.txt, it.txt...>
```

## Risultati (30/12/2026, 120 parole mai viste × 5 coppie di lingue = 600 frasi)

| Modello | Passa i controlli automatici | Giudicate a mano (40 a caso) |
|---|---|---|
| Le nostre frasi (riferimento) | 99% | — |
| 0.5B senza addestramento (3 esempi nella domanda) | 43% | quasi tutte sbagliate |
| 0.5B addestrato | 76% | ~1 su 4 giusta e naturale |
| 1.5B senza addestramento, 100 frasi | 56% | ~1 su 2 |
| **1.5B addestrato** | **78%** | **~1 su 2 giusta e naturale, ~1 su 5 da ritoccare, ~1 su 3 sbagliata** |

I controlli automatici vedono se la parola e la traduzione ci sono, se la lingua è giusta, la
punteggiatura, le parole vietate; non vedono gli errori di grammatica né le traduzioni sbagliate.
Esempi del 1.5B addestrato:

- giuste: *Elle a une bonne maîtrise de la langue. → Sie hat eine gute Beherrschung der Sprache.*;
  *I have a headache and can't go to work. → Ho un mal di testa e non posso andare al lavoro.*
- sbagliate: *Devo sbuciare questi patate* (sbucciare, queste); *Ha salito la scala* (è salito);
  *Der Wind wehtet den Stoff* (wehtun non si usa così); traduzioni che cambiano senso (*in the city* → *à Paris*).

**Conclusione**: le frasi non si possono pubblicare senza che qualcuno le legga. Il modello serve come
bozza: scrive in un'ora frasi per centinaia di parole, poi una persona tiene quelle giuste (circa metà)
e corregge le altre. Per frasi pubblicabili senza revisione serve un modello più grande (es.
Qwen2.5-7B, sempre Apache 2.0) addestrato su una scheda video a noleggio: qui sul nostro computer non ci sta.
