import argparse
import json
import math
from pathlib import Path

import torch
import torch.nn as nn
from torch.nn import functional as F


class TinyGPT(nn.Module):
    def __init__(self, vocab_size, block_size=128, n_embd=128, n_head=4, n_layer=2):
        super().__init__()
        self.block_size = block_size
        self.token_embedding = nn.Embedding(vocab_size, n_embd)
        self.position_embedding = nn.Embedding(block_size, n_embd)
        layer = nn.TransformerEncoderLayer(
            d_model=n_embd,
            nhead=n_head,
            dim_feedforward=4 * n_embd,
            dropout=0.1,
            batch_first=True,
            activation="gelu",
        )
        self.blocks = nn.TransformerEncoder(layer, num_layers=n_layer)
        self.norm = nn.LayerNorm(n_embd)
        self.output = nn.Linear(n_embd, vocab_size, bias=False)
        self.output.weight = self.token_embedding.weight

    def forward(self, x, targets=None):
        batch, length = x.shape
        positions = torch.arange(length, device=x.device)
        h = self.token_embedding(x) + self.position_embedding(positions)[None, :, :]
        # True values mask future positions in PyTorch TransformerEncoder.
        causal_mask = torch.triu(
            torch.ones(length, length, device=x.device, dtype=torch.bool), diagonal=1
        )
        h = self.blocks(h, mask=causal_mask)
        logits = self.output(self.norm(h))
        loss = None
        if targets is not None:
            loss = F.cross_entropy(logits.reshape(-1, logits.size(-1)), targets.reshape(-1))
        return logits, loss

    @torch.no_grad()
    def generate(self, idx, max_new_tokens=300, temperature=0.8):
        self.eval()
        for _ in range(max_new_tokens):
            idx_cond = idx[:, -self.block_size:]
            logits, _ = self(idx_cond)
            logits = logits[:, -1, :] / max(temperature, 1e-5)
            probs = F.softmax(logits, dim=-1)
            next_id = torch.multinomial(probs, num_samples=1)
            idx = torch.cat((idx, next_id), dim=1)
        return idx


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data/example.txt")
    parser.add_argument("--steps", type=int, default=300)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--block-size", type=int, default=128)
    parser.add_argument("--learning-rate", type=float, default=3e-4)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    torch.manual_seed(args.seed)
    text = Path(args.data).read_text(encoding="utf-8")
    if len(text) < 500:
        raise ValueError("The corpus is too small for this demo; add more permitted text.")

    alphabet = sorted(set(text))
    stoi = {ch: i for i, ch in enumerate(alphabet)}
    itos = {i: ch for ch, i in stoi.items()}
    encoded = torch.tensor([stoi[ch] for ch in text], dtype=torch.long)

    split = int(0.9 * len(encoded))
    train_data = encoded[:split]
    val_data = encoded[split:]
    if len(val_data) <= args.block_size:
        raise ValueError("Add more text so the validation split exceeds block size.")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Device: {device}")
    print(f"Characters: {len(text):,} | Vocabulary: {len(alphabet)}")

    model = TinyGPT(len(alphabet), block_size=args.block_size).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)

    def get_batch(source):
        max_start = len(source) - args.block_size - 1
        starts = torch.randint(max_start + 1, (args.batch_size,))
        x = torch.stack([source[i:i + args.block_size] for i in starts])
        y = torch.stack([source[i + 1:i + args.block_size + 1] for i in starts])
        return x.to(device), y.to(device)

    @torch.no_grad()
    def estimate_loss():
        model.eval()
        results = {}
        for name, source in (("train", train_data), ("validation", val_data)):
            losses = []
            for _ in range(10):
                xb, yb = get_batch(source)
                _, loss = model(xb, yb)
                losses.append(loss.item())
            results[name] = sum(losses) / len(losses)
        model.train()
        return results

    model.train()
    for step in range(1, args.steps + 1):
        xb, yb = get_batch(train_data)
        _, loss = model(xb, yb)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()

        if step == 1 or step % 50 == 0 or step == args.steps:
            metrics = estimate_loss()
            print(
                f"step {step:4d}/{args.steps} | "
                f"train loss {metrics['train']:.4f} | "
                f"validation loss {metrics['validation']:.4f}"
            )

    checkpoint = {
        "model_state": model.state_dict(),
        "vocab": alphabet,
        "config": {"block_size": args.block_size, "n_embd": 128, "n_head": 4, "n_layer": 2},
    }
    torch.save(checkpoint, "checkpoint.pt")
    Path("vocab.json").write_text(
        json.dumps({"itos": alphabet}, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    prompt = text[:1]
    start = torch.tensor([[stoi[prompt]]], dtype=torch.long, device=device)
    generated = model.generate(start, max_new_tokens=250)[0].tolist()
    print("\n--- SAMPLE OUTPUT ---")
    print("".join(itos[i] for i in generated))
    print("\nSaved: checkpoint.pt and vocab.json")


if __name__ == "__main__":
    main()
