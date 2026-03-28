import pytest
import requests
import os

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture
def base_url():
    """Base URL from environment"""
    return os.environ.get('EXPO_PUBLIC_BACKEND_URL').rstrip('/')

@pytest.fixture
def test_user_token(api_client, base_url):
    """Get token for existing test user"""
    response = api_client.post(f"{base_url}/api/auth/login", json={
        "email": "test@freshkeep.com",
        "password": "Test123!"
    })
    if response.status_code == 200:
        return response.json().get("token")
    return None

@pytest.fixture
def auth_headers(test_user_token):
    """Headers with auth token"""
    if test_user_token:
        return {"Authorization": f"Bearer {test_user_token}", "Content-Type": "application/json"}
    return {"Content-Type": "application/json"}
