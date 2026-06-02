import torch
from torchvision import datasets, transforms, models
from torch import nn, optim
from torch.utils.data import DataLoader
import os
from collections import Counter

print("Script started...")

# PATHS
train_dir = "datasets/train"
val_dir = "datasets/val"
test_dir = "datasets/test"

BATCH_SIZE = 32
EPOCHS = 20
PATIENCE = 5
LEARNING_RATE = 3e-4

# ImageNet stats for MobileNet
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

# TRANSFORMS
train_transform = transforms.Compose([
    transforms.RandomResizedCrop(224, scale=(0.75, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(20),
    transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.15, hue=0.02),
    transforms.ToTensor(),
    transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
])

eval_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
])

# LOAD DATA
train_dataset = datasets.ImageFolder(train_dir, transform=train_transform)
val_dataset = datasets.ImageFolder(val_dir, transform=eval_transform)
test_dataset = datasets.ImageFolder(test_dir, transform=eval_transform)

print("Classes:", train_dataset.classes)
print("Train size:", len(train_dataset))
print("Val size:", len(val_dataset))
print("Test size:", len(test_dataset))

train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True)
val_loader = DataLoader(val_dataset, batch_size=BATCH_SIZE)

# MODEL
model = models.mobilenet_v2(weights="IMAGENET1K_V1")
model.classifier[1] = nn.Linear(model.last_channel, len(train_dataset.classes))

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model.to(device)

print(f"Using device: {device}")

# Handle class imbalance with weighted loss
class_counts = Counter(train_dataset.targets)
weights = [1.0 / class_counts[idx] for idx in range(len(train_dataset.classes))]
class_weights = torch.tensor(weights, dtype=torch.float32, device=device)

# TRAINING
criterion = nn.CrossEntropyLoss(weight=class_weights, label_smoothing=0.05)
optimizer = optim.AdamW(model.parameters(), lr=LEARNING_RATE, weight_decay=1e-4)
scheduler = optim.lr_scheduler.ReduceLROnPlateau(
    optimizer, mode="max", factor=0.5, patience=2
)

def train_epoch():
    model.train()
    total = 0
    correct = 0
    running_loss = 0.0

    for images, labels in train_loader:
        images, labels = images.to(device), labels.to(device)

        outputs = model(images)
        loss = criterion(outputs, labels)

        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

        running_loss += loss.item() * labels.size(0)

        _, preds = torch.max(outputs, 1)
        correct += (preds == labels).sum().item()
        total += labels.size(0)

    acc = 100 * correct / total if total > 0 else 0
    avg_loss = running_loss / total if total > 0 else 0
    return avg_loss, acc

def evaluate():
    model.eval()
    total = 0
    correct = 0
    running_loss = 0.0

    with torch.no_grad():
        for images, labels in val_loader:
            images, labels = images.to(device), labels.to(device)
            outputs = model(images)
            loss = criterion(outputs, labels)
            _, preds = torch.max(outputs, 1)

            running_loss += loss.item() * labels.size(0)
            correct += (preds == labels).sum().item()
            total += labels.size(0)

    acc = 100 * correct / total if total > 0 else 0
    avg_loss = running_loss / total if total > 0 else 0
    return avg_loss, acc

# TRAIN LOOP
print("Starting training...")

best_val_acc = 0.0
epochs_without_improvement = 0

for epoch in range(EPOCHS):
    train_loss, train_acc = train_epoch()
    val_loss, val_acc = evaluate()
    scheduler.step(val_acc)

    current_lr = optimizer.param_groups[0]["lr"]

    print(f"Epoch {epoch+1}/{EPOCHS} | lr={current_lr:.6f}")
    print(
        f"Train Loss: {train_loss:.4f} | Train Acc: {train_acc:.2f}% | "
        f"Val Loss: {val_loss:.4f} | Val Acc: {val_acc:.2f}%"
    )

    if val_acc > best_val_acc:
        best_val_acc = val_acc
        epochs_without_improvement = 0
        os.makedirs("backend/data", exist_ok=True)
        torch.save(model.state_dict(), "backend/data/food_model.pth")
        print(f"Best model updated at val acc: {best_val_acc:.2f}%")
    else:
        epochs_without_improvement += 1

    if epochs_without_improvement >= PATIENCE:
        print(f"Early stopping triggered at epoch {epoch+1}")
        break

# SAVE CLASSES FILE
os.makedirs("backend/data", exist_ok=True)
with open("backend/data/classes.txt", "w", encoding="utf-8") as f:
    for class_name in train_dataset.classes:
        f.write(f"{class_name}\n")

print(f"✅ Training finished. Best val acc: {best_val_acc:.2f}%")
print("✅ Model and classes saved successfully!")