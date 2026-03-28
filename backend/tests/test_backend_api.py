"""Backend API Tests for FreshKeep

Modules tested:
- Health check
- Auth (register, login, /auth/me)
- Onboarding
- Pantry CRUD operations
- Shopping list CRUD
- Dashboard stats
- Household management
- Activity logs
"""

import pytest
import requests
import os
import time

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL').rstrip('/')

class TestHealth:
    """Health check endpoint"""
    
    def test_health_check(self, api_client):
        response = api_client.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "timestamp" in data
        print("✓ Health check passed")


class TestAuth:
    """Authentication endpoints"""
    
    def test_register_new_user(self, api_client):
        """Register test2@freshkeep.com"""
        # Clean up if exists
        timestamp = int(time.time())
        email = f"test2_{timestamp}@freshkeep.com"
        
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Test User 2",
            "email": email,
            "password": "Test123!"
        })
        
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        assert "user" in data
        assert "token" in data
        assert data["user"]["email"] == email
        assert data["user"]["name"] == "Test User 2"
        assert data["user"]["onboarding_complete"] == False
        print(f"✓ User registration successful: {email}")
        
        # Store for next test
        pytest.new_user_email = email
        pytest.new_user_token = data["token"]
    
    def test_login_existing_user(self, api_client):
        """Login with test@freshkeep.com"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "test@freshkeep.com",
            "password": "Test123!"
        })
        
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "user" in data
        assert "token" in data
        assert data["user"]["email"] == "test@freshkeep.com"
        print("✓ Login successful for existing user")
        
        pytest.existing_user_token = data["token"]
    
    def test_login_invalid_credentials(self, api_client):
        """Test login with wrong password"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "test@freshkeep.com",
            "password": "WrongPassword123!"
        })
        
        assert response.status_code == 401
        print("✓ Invalid credentials rejected correctly")
    
    def test_auth_me_with_token(self, api_client):
        """Test /auth/me with valid token"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == "test@freshkeep.com"
        assert "user_id" in data
        print("✓ /auth/me returned user data")
    
    def test_auth_me_without_token(self, api_client):
        """Test /auth/me without token"""
        response = api_client.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401
        print("✓ Unauthorized access blocked")


class TestOnboarding:
    """Onboarding flow"""
    
    def test_complete_onboarding(self, api_client):
        """Complete onboarding for new user"""
        if not hasattr(pytest, 'new_user_token'):
            pytest.skip("No new user token available")
        
        response = api_client.post(
            f"{BASE_URL}/api/onboarding",
            headers={"Authorization": f"Bearer {pytest.new_user_token}"},
            json={
                "dietary_preference": "veg",
                "location_city": "Mumbai",
                "location_country": "India",
                "adults_count": 2,
                "children_count": 1,
                "children_ages": [5],
                "veggie_storage": "fridge"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["onboarding_complete"] == True
        assert data["dietary_preference"] == "veg"
        assert data["household_id"] is not None
        print("✓ Onboarding completed and household created")
        
        pytest.new_user_household_id = data["household_id"]


class TestHousehold:
    """Household management"""
    
    def test_get_household(self, api_client):
        """Get household info"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.get(
            f"{BASE_URL}/api/household",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "household_id" in data
        assert "members" in data
        assert "invite_code" in data
        print("✓ Household info retrieved")


class TestPantry:
    """Pantry CRUD operations"""
    
    def test_add_pantry_item(self, api_client):
        """Add item to pantry"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.post(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={
                "name": "TEST_Tomatoes",
                "quantity": 5,
                "unit": "pieces",
                "category": "Vegetables",
                "storage_location": "fridge",
                "expiry_date": "2026-02-15",
                "is_essential": True,
                "notes": "Fresh from market"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "TEST_Tomatoes"
        assert data["quantity"] == 5
        assert data["category"] == "Vegetables"
        assert "item_id" in data
        assert "status" in data
        print(f"✓ Pantry item added: {data['item_id']}")
        
        pytest.test_item_id = data["item_id"]
        
        # Verify persistence with GET
        get_response = api_client.get(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        assert get_response.status_code == 200
        items = get_response.json()
        assert any(item["item_id"] == pytest.test_item_id for item in items)
        print("✓ Item persisted in database")
    
    def test_get_pantry_items(self, api_client):
        """Get all pantry items"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.get(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Retrieved {len(data)} pantry items")
    
    def test_update_pantry_item(self, api_client):
        """Update pantry item"""
        if not hasattr(pytest, 'test_item_id'):
            pytest.skip("No test item available")
        
        response = api_client.put(
            f"{BASE_URL}/api/pantry/{pytest.test_item_id}",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={
                "quantity": 3,
                "notes": "Updated quantity"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["quantity"] == 3
        assert data["notes"] == "Updated quantity"
        print("✓ Pantry item updated")
        
        # Verify update persisted
        get_response = api_client.get(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        items = get_response.json()
        updated_item = next((item for item in items if item["item_id"] == pytest.test_item_id), None)
        assert updated_item is not None
        assert updated_item["quantity"] == 3
        print("✓ Update persisted in database")
    
    def test_finish_pantry_item(self, api_client):
        """Mark item as finished"""
        if not hasattr(pytest, 'test_item_id'):
            pytest.skip("No test item available")
        
        response = api_client.post(
            f"{BASE_URL}/api/pantry/{pytest.test_item_id}/finish",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["item"]["status"] == "finished"
        assert "is_essential" in data
        print("✓ Item marked as finished")
    
    def test_discard_pantry_item(self, api_client):
        """Mark item as discarded"""
        # Create a new item to discard
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        create_response = api_client.post(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={
                "name": "TEST_Expired_Milk",
                "quantity": 1,
                "unit": "L",
                "category": "Dairy"
            }
        )
        item_id = create_response.json()["item_id"]
        
        response = api_client.post(
            f"{BASE_URL}/api/pantry/{item_id}/discard",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        print("✓ Item discarded")
    
    def test_delete_pantry_item(self, api_client):
        """Delete pantry item"""
        # Create item to delete
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        create_response = api_client.post(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={
                "name": "TEST_ToDelete",
                "quantity": 1,
                "unit": "pieces",
                "category": "Other"
            }
        )
        item_id = create_response.json()["item_id"]
        
        response = api_client.delete(
            f"{BASE_URL}/api/pantry/{item_id}",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        print("✓ Item deleted")
        
        # Verify deletion
        get_response = api_client.get(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        items = get_response.json()
        assert not any(item["item_id"] == item_id for item in items)
        print("✓ Deletion verified")


class TestShopping:
    """Shopping list CRUD operations"""
    
    def test_add_shopping_item(self, api_client):
        """Add item to shopping list"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.post(
            f"{BASE_URL}/api/shopping",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={
                "name": "TEST_Bread",
                "quantity": 2,
                "unit": "loaves",
                "category": "Snacks & Packaged Food"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "TEST_Bread"
        assert data["is_checked"] == False
        assert "shop_id" in data
        print(f"✓ Shopping item added: {data['shop_id']}")
        
        pytest.test_shop_id = data["shop_id"]
    
    def test_get_shopping_list(self, api_client):
        """Get shopping list"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.get(
            f"{BASE_URL}/api/shopping",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Retrieved {len(data)} shopping items")
    
    def test_update_shopping_item_check(self, api_client):
        """Check off shopping item"""
        if not hasattr(pytest, 'test_shop_id'):
            pytest.skip("No test shopping item available")
        
        response = api_client.put(
            f"{BASE_URL}/api/shopping/{pytest.test_shop_id}",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={"is_checked": True}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["is_checked"] == True
        print("✓ Shopping item checked")
    
    def test_delete_shopping_item(self, api_client):
        """Delete shopping item"""
        if not hasattr(pytest, 'test_shop_id'):
            pytest.skip("No test shopping item available")
        
        response = api_client.delete(
            f"{BASE_URL}/api/shopping/{pytest.test_shop_id}",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        print("✓ Shopping item deleted")


class TestDashboard:
    """Dashboard stats"""
    
    def test_get_dashboard_stats(self, api_client):
        """Get dashboard statistics"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.get(
            f"{BASE_URL}/api/dashboard",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "total_items" in data
        assert "expiring_soon" in data
        assert "expired" in data
        assert "shopping_count" in data
        assert "recent_activity" in data
        assert isinstance(data["total_items"], int)
        assert isinstance(data["recent_activity"], list)
        print(f"✓ Dashboard stats: {data['total_items']} items, {data['expiring_soon']} expiring, {data['shopping_count']} to buy")


class TestLogs:
    """Activity logs"""
    
    def test_get_activity_logs(self, api_client):
        """Get activity logs"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.get(
            f"{BASE_URL}/api/logs",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        if len(data) > 0:
            log = data[0]
            assert "action" in log
            assert "item_name" in log
            assert "user_name" in log
            assert "created_at" in log
        print(f"✓ Retrieved {len(data)} activity logs")


class TestFreshUserFlow:
    """Test complete flow for fresh user registration"""
    
    def test_fresh_user_register_and_onboard(self, api_client):
        """Register testrun@freshkeep.com and complete onboarding"""
        timestamp = int(time.time())
        email = f"testrun_{timestamp}@freshkeep.com"
        
        # Register
        reg_response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Test Run User",
            "email": email,
            "password": "Test123!"
        })
        
        assert reg_response.status_code == 200
        reg_data = reg_response.json()
        assert reg_data["user"]["onboarding_complete"] == False
        assert reg_data["user"]["household_id"] is None
        print(f"✓ Fresh user registered: {email}")
        
        fresh_token = reg_data["token"]
        
        # Complete onboarding
        onboard_response = api_client.post(
            f"{BASE_URL}/api/onboarding",
            headers={"Authorization": f"Bearer {fresh_token}"},
            json={
                "dietary_preference": "veg",
                "location_city": "Delhi",
                "location_country": "India",
                "adults_count": 1,
                "children_count": 0,
                "children_ages": [],
                "veggie_storage": "fridge",
                "household_name": "Test Run Home"
            }
        )
        
        assert onboard_response.status_code == 200
        onboard_data = onboard_response.json()
        assert onboard_data["onboarding_complete"] == True
        assert onboard_data["household_id"] is not None
        print(f"✓ Onboarding completed, household created: {onboard_data['household_id']}")
        
        pytest.fresh_user_token = fresh_token
        pytest.fresh_user_household_id = onboard_data["household_id"]
    
    def test_fresh_user_add_pantry_item(self, api_client):
        """Add pantry item after onboarding - should succeed with 200"""
        if not hasattr(pytest, 'fresh_user_token'):
            pytest.skip("No fresh user token available")
        
        response = api_client.post(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.fresh_user_token}"},
            json={
                "name": "TEST_Fresh_User_Item",
                "quantity": 2,
                "unit": "kg",
                "category": "Grains & Pulses",
                "storage_location": "pantry",
                "is_essential": False
            }
        )
        
        assert response.status_code == 200, f"Expected 200 but got {response.status_code}: {response.text}"
        data = response.json()
        assert data["name"] == "TEST_Fresh_User_Item"
        assert "item_id" in data
        print("✓ Fresh user successfully added pantry item after onboarding")


class TestAutoShelfLife:
    """Test auto shelf-life computation"""
    
    def test_add_item_without_expiry_date(self, api_client):
        """Add item WITHOUT expiry_date - should auto-compute from category default"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        response = api_client.post(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={
                "name": "TEST_Atta",
                "quantity": 5,
                "unit": "kg",
                "category": "Grains & Pulses",
                "storage_location": "pantry",
                "is_essential": True
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "TEST_Atta"
        assert data["expiry_date"] is not None, "Expiry date should be auto-computed"
        assert data["shelf_life_days"] == 180, "Grains & Pulses default shelf life is 180 days"
        print(f"✓ Auto shelf-life computed: {data['shelf_life_days']} days, expiry: {data['expiry_date']}")
        
        pytest.atta_item_id = data["item_id"]
    
    def test_finish_essential_item_adds_to_shopping(self, api_client):
        """Finish essential item - should auto-add to shopping list"""
        if not hasattr(pytest, 'atta_item_id'):
            pytest.skip("No atta item available")
        
        # Finish the item
        finish_response = api_client.post(
            f"{BASE_URL}/api/pantry/{pytest.atta_item_id}/finish",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert finish_response.status_code == 200
        finish_data = finish_response.json()
        assert finish_data["is_essential"] == True
        print("✓ Essential item finished")
        
        # Check shopping list
        shopping_response = api_client.get(
            f"{BASE_URL}/api/shopping",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"}
        )
        
        assert shopping_response.status_code == 200
        shopping_items = shopping_response.json()
        atta_in_shopping = any(item["name"] == "TEST_Atta" and item["source"] == "auto_essential" for item in shopping_items)
        assert atta_in_shopping, "Essential item should be auto-added to shopping list"
        print("✓ Essential item auto-added to shopping list")


class TestMasterGroceryItems:
    """Test master grocery items collection"""
    
    def test_get_master_items(self, api_client):
        """GET /api/master-items should return items"""
        response = api_client.get(f"{BASE_URL}/api/master-items")
        
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Retrieved {len(data)} master grocery items")
        
        # Verify structure if items exist
        if len(data) > 0:
            item = data[0]
            assert "master_id" in item
            assert "primary_name" in item
            assert "category" in item
            assert "avg_shelf_life_days" in item
            print(f"✓ Master item structure verified: {item['primary_name']}")
    
    def test_master_items_created_on_pantry_add(self, api_client):
        """Adding pantry item should create master grocery item"""
        if not hasattr(pytest, 'existing_user_token'):
            pytest.skip("No token available")
        
        unique_name = f"TEST_UniqueItem_{int(time.time())}"
        
        # Add pantry item
        pantry_response = api_client.post(
            f"{BASE_URL}/api/pantry",
            headers={"Authorization": f"Bearer {pytest.existing_user_token}"},
            json={
                "name": unique_name,
                "quantity": 1,
                "unit": "pieces",
                "category": "Other",
                "storage_location": "pantry"
            }
        )
        
        assert pantry_response.status_code == 200
        pantry_data = pantry_response.json()
        assert "master_item_id" in pantry_data
        print(f"✓ Pantry item created with master_item_id: {pantry_data['master_item_id']}")
        
        # Search master items
        master_response = api_client.get(f"{BASE_URL}/api/master-items?q={unique_name}")
        assert master_response.status_code == 200
        master_items = master_response.json()
        
        # Should find the item we just added
        found = any(item["primary_name"].lower() == unique_name.lower() for item in master_items)
        assert found, f"Master item '{unique_name}' should exist after adding to pantry"
        print(f"✓ Master grocery item created for '{unique_name}'")
