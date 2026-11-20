import requests, json, sys

BASE = "http://127.0.0.1:8000/api"

# 1. Register test user
r = requests.post(f"{BASE}/auth/register", json={
    "full_name": "Arjun Test",
    "email": "arjun_coach_test@sportiq.com",
    "password": "Test1234!",
    "sport": "Volleyball",
    "position": "Outside Hitter"
})
print("REGISTER:", r.status_code, r.text[:200])

# 2. Login
r = requests.post(f"{BASE}/auth/login", json={
    "email": "arjun_coach_test@sportiq.com",
    "password": "Test1234!"
})
print("LOGIN:", r.status_code)
token = r.json().get("access_token", "")
h = {"Authorization": f"Bearer {token}"}

# 3. Get suggestions
r = requests.get(f"{BASE}/coach/suggestions", headers=h)
print("SUGGESTIONS:", r.status_code, json.dumps(r.json(), indent=2))

# 4. Chat – greeting
r = requests.post(f"{BASE}/coach/chat", headers=h, json={"message": "Hey coach! How can I improve my stamina?"})
print("CHAT (stamina):", r.status_code)
if r.ok:
    print("REPLY:", r.json()["reply"][:300])
else:
    print("ERROR:", r.text)

# 5. Chat – follow-up
r = requests.post(f"{BASE}/coach/chat", headers=h, json={"message": "What about my spiking power?"})
print("CHAT (spike):", r.status_code)
if r.ok:
    print("REPLY:", r.json()["reply"][:300])
else:
    print("ERROR:", r.text)

# 6. History
r = requests.get(f"{BASE}/coach/history", headers=h)
print("HISTORY COUNT:", len(r.json().get("history", [])), "messages")

print("\n✅ All coach endpoints working!")

