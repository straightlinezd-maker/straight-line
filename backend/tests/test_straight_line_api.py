"""
Backend API tests for STRAIGHT LINE Boat Platform
Tests: Auth, User Management, Boats, Reservations, Stats
"""
import pytest
import requests
import os
from dotenv import load_dotenv

# Load frontend .env for EXPO_PUBLIC_BACKEND_URL
load_dotenv('/app/frontend/.env')

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
if not BASE_URL:
    raise ValueError("EXPO_PUBLIC_BACKEND_URL not found in environment")
BASE_URL = BASE_URL.rstrip('/')

# Test credentials from /app/memory/test_credentials.md
ADMIN_EMAIL = "admin@straightline.hr"
ADMIN_PASSWORD = "StraightLine2024!"

class TestAuth:
    """Authentication endpoint tests"""

    def test_health_check(self):
        """Verify API is running"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "STRAIGHT LINE" in data["service"]

    def test_admin_login_success(self):
        """Test admin login with correct credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert "user" in data
        assert data["user"]["email"] == ADMIN_EMAIL.lower()
        assert data["user"]["role"] == "super_admin"
        assert data["user"]["status"] == "approved"

    def test_login_invalid_credentials(self):
        """Test login with wrong password"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        data = response.json()
        assert "Invalid email or password" in data["detail"]

    def test_login_nonexistent_user(self):
        """Test login with non-existent email"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@example.com",
            "password": "password123"
        })
        assert response.status_code == 401

    def test_register_new_client(self):
        """Test client registration creates pending user"""
        import uuid
        test_email = f"TEST_client_{uuid.uuid4().hex[:8]}@example.com"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_email,
            "password": "TestPass123!",
            "first_name": "Test",
            "last_name": "Client",
            "phone": "+385991234567",
            "address": "Test Address 123",
            "city": "Zagreb",
            "country": "Croatia",
            "company": "Test Company"
        })
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "approval" in data["message"].lower()
        assert data["user"]["email"] == test_email.lower()
        assert data["user"]["role"] == "client"
        assert data["user"]["status"] == "pending"

    def test_register_duplicate_email(self):
        """Test registration with existing email fails"""
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": ADMIN_EMAIL,
            "password": "TestPass123!",
            "first_name": "Test",
            "last_name": "User",
            "phone": "",
            "address": "",
            "city": "",
            "country": "",
            "company": ""
        })
        assert response.status_code == 400
        data = response.json()
        assert "already registered" in data["detail"].lower()

    def test_login_pending_user_blocked(self):
        """Test that pending users cannot login"""
        import uuid
        test_email = f"TEST_pending_{uuid.uuid4().hex[:8]}@example.com"
        
        # Register user
        requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_email,
            "password": "TestPass123!",
            "first_name": "Pending",
            "last_name": "User",
            "phone": "",
            "address": "",
            "city": "",
            "country": "",
            "company": ""
        })
        
        # Try to login
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_email,
            "password": "TestPass123!"
        })
        assert response.status_code == 403
        data = response.json()
        assert "pending approval" in data["detail"].lower()

    def test_get_me_with_valid_token(self):
        """Test /auth/me with valid token"""
        # Login first
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = login_response.json()["access_token"]
        
        # Get current user
        response = requests.get(f"{BASE_URL}/api/auth/me", headers={
            "Authorization": f"Bearer {token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert "user" in data
        assert data["user"]["email"] == ADMIN_EMAIL.lower()

    def test_get_me_without_token(self):
        """Test /auth/me without token fails"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401


class TestUserManagement:
    """User management tests (admin only)"""

    @pytest.fixture
    def admin_token(self):
        """Get admin access token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return response.json()["access_token"]

    def test_list_users_as_admin(self, admin_token):
        """Test admin can list all users"""
        response = requests.get(f"{BASE_URL}/api/users", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert "users" in data
        assert isinstance(data["users"], list)
        # Should have at least admin user
        assert len(data["users"]) >= 1

    def test_list_users_without_auth(self):
        """Test listing users without auth fails"""
        response = requests.get(f"{BASE_URL}/api/users")
        assert response.status_code == 401

    def test_approve_pending_user(self, admin_token):
        """Test admin can approve pending user"""
        import uuid
        test_email = f"TEST_approve_{uuid.uuid4().hex[:8]}@example.com"
        
        # Create pending user
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_email,
            "password": "TestPass123!",
            "first_name": "Approve",
            "last_name": "Test",
            "phone": "",
            "address": "",
            "city": "",
            "country": "",
            "company": ""
        })
        user_id = reg_response.json()["user"]["id"]
        
        # Approve user
        response = requests.put(
            f"{BASE_URL}/api/users/{user_id}/status",
            json={"status": "approved"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        
        # Verify user can now login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_email,
            "password": "TestPass123!"
        })
        assert login_response.status_code == 200

    def test_reject_user(self, admin_token):
        """Test admin can reject user"""
        import uuid
        test_email = f"TEST_reject_{uuid.uuid4().hex[:8]}@example.com"
        
        # Create pending user
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_email,
            "password": "TestPass123!",
            "first_name": "Reject",
            "last_name": "Test",
            "phone": "",
            "address": "",
            "city": "",
            "country": "",
            "company": ""
        })
        user_id = reg_response.json()["user"]["id"]
        
        # Reject user
        response = requests.put(
            f"{BASE_URL}/api/users/{user_id}/status",
            json={"status": "rejected"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        
        # Verify user cannot login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_email,
            "password": "TestPass123!"
        })
        assert login_response.status_code == 403
        assert "rejected" in login_response.json()["detail"].lower()


class TestBoats:
    """Boat CRUD tests"""

    @pytest.fixture
    def admin_token(self):
        """Get admin access token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return response.json()["access_token"]

    def test_create_boat_as_admin(self, admin_token):
        """Test admin can create boat"""
        response = requests.post(f"{BASE_URL}/api/boats", json={
            "model": "TEST_Azimut 55",
            "manufacturer": "Azimut",
            "year": 2020,
            "length_m": 16.8,
            "width_m": 4.9,
            "draft_m": 1.3,
            "displacement_kg": 28000,
            "fuel_type": "Diesel",
            "engine_type": "Inboard",
            "engine_manufacturer": "Volvo Penta",
            "engine_ps": 800,
            "engine_hours": 250,
            "condition": "used_excellent",
            "options": ["Air Conditioning", "Generator", "Bow Thruster"],
            "inventory": ["Life Jackets", "Anchor", "Fenders"],
            "description": "Luxury motor yacht in excellent condition",
            "price": 850000,
            "location": "Split, Croatia",
            "cabins": 3,
            "berths": 6,
            "max_speed_knots": 32,
            "cruise_speed_knots": 26,
            "fuel_capacity_l": 2000,
            "water_capacity_l": 600,
            "hull_material": "Fiberglass",
            "boat_type": "Motor Yacht"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        assert response.status_code == 200
        data = response.json()
        assert "boat" in data
        assert data["boat"]["model"] == "TEST_Azimut 55"
        assert data["boat"]["manufacturer"] == "Azimut"
        assert data["boat"]["photo_count"] == 0
        return data["boat"]["id"]

    def test_list_boats_as_admin(self, admin_token):
        """Test admin can list boats"""
        response = requests.get(f"{BASE_URL}/api/boats", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert "boats" in data
        assert isinstance(data["boats"], list)

    def test_get_boat_details(self, admin_token):
        """Test getting boat details"""
        # Create a boat first
        create_response = requests.post(f"{BASE_URL}/api/boats", json={
            "model": "TEST_Bavaria 46",
            "manufacturer": "Bavaria",
            "year": 2019,
            "price": 250000,
            "boat_type": "Sailing Yacht"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        
        boat_id = create_response.json()["boat"]["id"]
        
        # Get boat details
        response = requests.get(f"{BASE_URL}/api/boats/{boat_id}", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert "boat" in data
        assert data["boat"]["id"] == boat_id
        assert data["boat"]["model"] == "TEST_Bavaria 46"
        assert "photos" in data["boat"]

    def test_list_boats_without_auth(self):
        """Test listing boats without auth fails"""
        response = requests.get(f"{BASE_URL}/api/boats")
        assert response.status_code == 401


class TestStats:
    """Dashboard stats tests"""

    @pytest.fixture
    def admin_token(self):
        """Get admin access token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return response.json()["access_token"]

    def test_get_stats_as_admin(self, admin_token):
        """Test admin can get dashboard stats"""
        response = requests.get(f"{BASE_URL}/api/stats", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert "total_boats" in data
        assert "total_users" in data
        assert "pending_users" in data
        assert "total_reservations" in data
        assert "pending_reservations" in data
        # Verify data types
        assert isinstance(data["total_boats"], int)
        assert isinstance(data["total_users"], int)
        assert isinstance(data["pending_users"], int)
        # Should have at least admin user
        assert data["total_users"] >= 1

    def test_get_stats_without_auth(self):
        """Test stats endpoint requires auth"""
        response = requests.get(f"{BASE_URL}/api/stats")
        assert response.status_code == 401


class TestReservations:
    """Reservation request tests"""

    @pytest.fixture
    def admin_token(self):
        """Get admin access token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return response.json()["access_token"]

    @pytest.fixture
    def approved_client_token(self, admin_token):
        """Create and approve a client user"""
        import uuid
        test_email = f"TEST_client_{uuid.uuid4().hex[:8]}@example.com"
        
        # Register
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_email,
            "password": "TestPass123!",
            "first_name": "Client",
            "last_name": "Test",
            "phone": "+385991234567",
            "address": "",
            "city": "",
            "country": "",
            "company": ""
        })
        user_id = reg_response.json()["user"]["id"]
        
        # Approve
        requests.put(
            f"{BASE_URL}/api/users/{user_id}/status",
            json={"status": "approved"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        
        # Login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_email,
            "password": "TestPass123!"
        })
        return login_response.json()["access_token"]

    def test_create_reservation(self, admin_token, approved_client_token):
        """Test approved client can create reservation"""
        # Create a boat first
        boat_response = requests.post(f"{BASE_URL}/api/boats", json={
            "model": "TEST_Reservation Boat",
            "manufacturer": "Test",
            "price": 100000,
            "boat_type": "Motor Yacht"
        }, headers={"Authorization": f"Bearer {admin_token}"})
        boat_id = boat_response.json()["boat"]["id"]
        
        # Create reservation
        response = requests.post(f"{BASE_URL}/api/reservations", json={
            "boat_id": boat_id,
            "message": "I'm interested in viewing this boat",
            "preferred_date": "2026-05-15"
        }, headers={"Authorization": f"Bearer {approved_client_token}"})
        
        assert response.status_code == 200
        data = response.json()
        assert "reservation" in data
        assert data["reservation"]["boat_id"] == boat_id
        assert data["reservation"]["status"] == "pending"

    def test_list_reservations_as_admin(self, admin_token):
        """Test admin can list all reservations"""
        response = requests.get(f"{BASE_URL}/api/reservations", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert "reservations" in data
        assert isinstance(data["reservations"], list)
