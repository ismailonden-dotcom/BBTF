import requests
import json
import traceback

BASE_URL = "http://localhost:8000/api"

def test_login():
    print("\n--- Testing Login (JSON) ---")
    url = f"{BASE_URL}/auth/login/json"
    payload = {
        "email": "dekan@istanbul.edu.tr",
        "password": "123456"
    }
    try:
        response = requests.post(url, json=payload)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 200:
            token = response.json().get("access_token")
            print("Login SUCCESS. Token received.")
            return token
        else:
            print(f"Login FAILED. Response: {response.text}")
            return None
    except Exception as e:
        print(f"Login EXCEPTION: {e}")
        return None

def test_create_meeting(token):
    print("\n--- Testing Create Meeting ---")
    url = f"{BASE_URL}/meetings"
    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "title": "Backend Test Toplantisi",
        "meeting_type": "Test Kurulu",
        "meeting_date": "2026-02-01T14:00:00",
        "location": "Sanal Ofis",
        "agenda": "Backend testi",
        "department_id": None,
        "attendees": []
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 201 or response.status_code == 200:
            print("Create Meeting SUCCESS.")
            return response.json().get("id")
        else:
            print(f"Create Meeting FAILED. Response: {response.text}")
            return None
    except Exception as e:
        print(f"Create Meeting EXCEPTION: {e}")
        return None

def test_list_meetings(token):
    print("\n--- Testing List Meetings ---")
    url = f"{BASE_URL}/meetings"
    headers = {"Authorization": f"Bearer {token}"}
    
    try:
        response = requests.get(url, headers=headers)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 200:
            meetings = response.json()
            print(f"List Meetings SUCCESS. Count: {len(meetings)}")
            return meetings
        else:
            print(f"List Meetings FAILED. Response: {response.text}")
            return None
    except Exception as e:
        print(f"List Meetings EXCEPTION: {e}")
        return None

if __name__ == "__main__":
    try:
        token = test_login()
        if token:
            meeting_id = test_create_meeting(token)
            test_list_meetings(token)
    except Exception as e:
        print(f"Test Suite Failed: {e}")
