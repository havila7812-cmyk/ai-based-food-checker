import requests

url = "http://127.0.0.1:8000/predict"

cases = [
    {"file": "test_images/dairy milk.jpg", "mode": "packed"},
    {"file": "test_images/kitkat.jpg", "mode": "unpacked"},
]

for case in cases:
    with open(case["file"], "rb") as f:
        files = {"file": f}
        data = {"mode": case["mode"], "user_id": 1}
        print(f"\n---- Request: {case['file']} mode={case['mode']} ----")
        try:
            resp = requests.post(url, files=files, data=data, timeout=60)
            print("Status:", resp.status_code)
            try:
                print(resp.json())
            except Exception:
                print(resp.text)
        except Exception as e:
            print("Request error:", e)
