# Food Analyzer AI Project

A full-stack AI system to analyze food images and predict freshness/type using deep learning and OCR.  
Includes a FastAPI backend (Python) and a React frontend.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Directory Structure](#directory-structure)
- [Setup Instructions](#setup-instructions)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Usage](#usage)
- [Modes Explained](#modes-explained)
- [Troubleshooting](#troubleshooting)
- [Development Log](#development-log)
- [Notes](#notes)

---

## Project Overview

- **Frontend:** React (Create React App)
- **Backend:** FastAPI (Python)
- **Model:** PyTorch for food classification
- **Modes:**
  - **Unpacked:** Direct image classification (heatmap available)
  - **Packed:** OCR-based label reading (no heatmap)

---

## Features

- Upload food images for freshness/type prediction
- Supports both unpacked (raw) and packed (labeled) food
- Heatmap visualization for unpacked food
- Scan history and result storage
- Responsive, user-friendly UI

---

## Directory Structure

```
mini_project/
│
├── backend/
│   ├── api/
│   │   └── main.py
│   ├── data/
│   │   ├── classes.txt
│   │   ├── food_model.pth
│   │   └── ...
│   ├── database/
│   ├── services/
│   └── ...
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── datasets/
├── test_images/
└── requirements.txt
```

---

## Setup Instructions

### Backend Setup

1. **Install Python dependencies:**
	```bash
	python -m venv .venv
	.venv\\Scripts\\activate  # On Windows
	pip install -r requirements.txt
	```

2. **Run the FastAPI server:**
	```bash
	cd backend/data/api
	uvicorn main:app --reload
	```
	- The backend will run at `http://127.0.0.1:8000`

3. **Model files:**
	- Ensure `food_model.pth` and `classes.txt` are present in the correct directory.

### Frontend Setup

1. **Install Node.js dependencies:**
	```bash
	cd frontend
	npm install
	```

2. **Start the React app:**
	```bash
	npm start
	```
	- The frontend will run at `http://localhost:3000` (or another port if specified)

3. **API Connection:**
	- The frontend connects to the backend at `http://127.0.0.1:8000`
	- If you change ports, update CORS settings in the backend and the API baseURL in `frontend/src/services/api.js`

---

## Usage

1. Open the frontend in your browser.
2. Upload a food image (choose packed or unpacked mode).
3. View prediction results and (for unpacked) heatmap.
4. Check scan history if implemented.

---

## Modes Explained

- **Unpacked:** For raw food items. The model predicts directly from the image and provides a heatmap.
- **Packed:** For packaged food with labels. The system uses OCR to read the label and predict freshness/type. No heatmap is available.

---

## Troubleshooting

- **CORS errors:** Ensure backend CORS settings allow your frontend port (e.g., 3000, 3002, 3004).
- **Model not found:** Check that `food_model.pth` and `classes.txt` are in the correct backend directory.
- **API errors:** Confirm both servers are running and API baseURL is correct in the frontend.

---

## Development Log

1. Bootstrapped React frontend and FastAPI backend.
2. Integrated PyTorch model and OCR logic.
3. Built endpoints for prediction and scan retrieval.
4. Developed file upload and result display UI.
5. Fixed CORS and connectivity issues.
6. Validated predictions for both modes.
7. Added heatmap for unpacked mode.
8. System is functional and ready for demo.

---

## Notes

- Heatmaps are only available for unpacked mode.
- For packed mode, only prediction text is shown.
- Update the progress log above for future changes.
