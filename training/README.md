# OUS AI — From-Scratch Training Lab

This directory is an isolated training workspace. It does not change the deployed web app.

## Goal

Train a tiny character-level causal language model with randomly initialized weights. This is a learning and pipeline-validation milestone, not a ChatGPT-level assistant.

## First run (Google Colab)

1. Open https://colab.research.google.com/
2. Create a new notebook.
3. In the first cell, run:

```python
!git clone --branch ous-ai-training https://github.com/merronoussama-cell/ous-ai.git
%cd ous-ai/training
!pip install -r requirements.txt
```

4. Run the training script:

```python
!python train.py --data data/example.txt --steps 300 --batch-size 16
```

5. The script writes `checkpoint.pt` and `vocab.json` in the current directory. Download them before the Colab session ends, or mount Google Drive and copy them there.

## Hardware

Start with CPU if no free GPU is assigned. If Colab offers a GPU, choose Runtime → Change runtime type → T4 GPU (if available). Free GPU access is not guaranteed and limits can change.

## Data rules

- Add only text you own or have permission to use.
- Keep a record of each dataset's source and license.
- Never put passwords, API keys, private messages, or personal data in the corpus.
- Split data into training and validation sets before serious experiments.

## Important limitations

The included sample corpus is intentionally tiny. The model will mostly memorize it and produce weak text. The first success criterion is that training runs, loss decreases, a checkpoint is saved, and text generation works. Quality comes later from substantially more clean, licensed data and compute.

## Next milestones

1. Verify a complete training run and checkpoint.
2. Expand a clean Arabic/English corpus with documented licenses.
3. Add validation loss, checkpoint resume, and experiment logs.
4. Increase model size only when data and hardware justify it.
5. Add instruction/conversation training after basic language modeling works.
