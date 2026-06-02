import requests

url = "http://127.0.0.1:8000/predict"
files = {"file": open("test_images/dairy milk.jpg", "rb")}
data = {"mode": "packed", "user_id": 1}

response = requests.post(url, files=files, data=data)
print(response.status_code)
print(response.text)
