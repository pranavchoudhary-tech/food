#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime, timezone, timedelta
import uuid
import subprocess
import os

class FoodMatchAPITester:
    def __init__(self, base_url="https://mealrescue-14.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.session_token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_result(self, test_name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name}")
        else:
            print(f"❌ {test_name} - {details}")
        
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details
        })

    def setup_test_user(self):
        """Create test user and session in MongoDB"""
        print("\n🔧 Setting up test user...")
        
        self.user_id = f"test-user-{int(datetime.now().timestamp())}"
        self.session_token = f"test_session_{int(datetime.now().timestamp())}"
        
        mongo_script = f"""
        use('test_database');
        var userId = '{self.user_id}';
        var sessionToken = '{self.session_token}';
        
        // Clean up any existing test data
        db.users.deleteMany({{email: /test\\.user\\./}});
        db.user_sessions.deleteMany({{session_token: /test_session/}});
        
        // Create test user
        db.users.insertOne({{
            id: userId,
            email: 'test.user.{int(datetime.now().timestamp())}@example.com',
            name: 'Test User',
            picture: 'https://via.placeholder.com/150',
            role: 'donor',
            address: 'Test Address, Test City',
            lat: 40.7128,
            lng: -74.0060,
            created_at: new Date()
        }});
        
        // Create test session
        db.user_sessions.insertOne({{
            user_id: userId,
            session_token: sessionToken,
            expires_at: new Date(Date.now() + 7*24*60*60*1000),
            created_at: new Date()
        }});
        
        print('Test user created with ID: ' + userId);
        print('Session token: ' + sessionToken);
        """
        
        try:
            result = subprocess.run(['mongosh', '--eval', mongo_script], 
                                  capture_output=True, text=True, timeout=30)
            if result.returncode == 0:
                self.log_result("Setup test user", True)
                return True
            else:
                self.log_result("Setup test user", False, f"MongoDB error: {result.stderr}")
                return False
        except Exception as e:
            self.log_result("Setup test user", False, f"Error: {str(e)}")
            return False

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n🔐 Testing Authentication Endpoints...")
        
        headers = {'Authorization': f'Bearer {self.session_token}'}
        
        # Test /api/auth/me
        try:
            response = requests.get(f"{self.api_url}/auth/me", headers=headers, timeout=10)
            if response.status_code == 200:
                user_data = response.json()
                if user_data.get('id') == self.user_id:
                    self.log_result("GET /api/auth/me", True)
                else:
                    self.log_result("GET /api/auth/me", False, "User ID mismatch")
            else:
                self.log_result("GET /api/auth/me", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/auth/me", False, f"Error: {str(e)}")

        # Test profile update
        try:
            profile_data = {"role": "donor", "address": "Updated Test Address"}
            response = requests.put(f"{self.api_url}/auth/profile", 
                                  json=profile_data, headers=headers, timeout=10)
            if response.status_code == 200:
                self.log_result("PUT /api/auth/profile", True)
            else:
                self.log_result("PUT /api/auth/profile", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("PUT /api/auth/profile", False, f"Error: {str(e)}")

    def test_listing_endpoints(self):
        """Test food listing endpoints"""
        print("\n🍽️ Testing Food Listing Endpoints...")
        
        headers = {'Authorization': f'Bearer {self.session_token}', 'Content-Type': 'application/json'}
        
        # Test create listing
        listing_data = {
            "title": "Test Food Donation",
            "description": "Fresh vegetables from test event",
            "quantity": "50 plates",
            "food_type": "Vegetables",
            "address": "Test Pickup Address",
            "lat": 40.7128,
            "lng": -74.0060
        }
        
        listing_id = None
        try:
            response = requests.post(f"{self.api_url}/listings", 
                                   json=listing_data, headers=headers, timeout=10)
            if response.status_code == 200:
                listing_response = response.json()
                listing_id = listing_response.get('id')
                self.log_result("POST /api/listings", True)
            else:
                self.log_result("POST /api/listings", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("POST /api/listings", False, f"Error: {str(e)}")

        # Test get all listings
        try:
            response = requests.get(f"{self.api_url}/listings", timeout=10)
            if response.status_code == 200:
                listings = response.json()
                self.log_result("GET /api/listings", True, f"Found {len(listings)} listings")
            else:
                self.log_result("GET /api/listings", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/listings", False, f"Error: {str(e)}")

        # Test get my listings
        try:
            response = requests.get(f"{self.api_url}/listings/my", headers=headers, timeout=10)
            if response.status_code == 200:
                my_listings = response.json()
                self.log_result("GET /api/listings/my", True, f"Found {len(my_listings)} my listings")
            else:
                self.log_result("GET /api/listings/my", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/listings/my", False, f"Error: {str(e)}")

        return listing_id

    def test_ai_prediction(self):
        """Test AI prediction endpoint"""
        print("\n🤖 Testing AI Prediction...")
        
        headers = {'Content-Type': 'application/json'}
        prediction_data = {
            "description": "Fresh vegetables from wedding event",
            "food_type": "Vegetables",
            "quantity": "50 plates"
        }
        
        try:
            response = requests.post(f"{self.api_url}/listings/predict", 
                                   json=prediction_data, headers=headers, timeout=30)
            if response.status_code == 200:
                prediction = response.json()
                if prediction.get('prediction'):
                    self.log_result("POST /api/listings/predict", True, "AI prediction received")
                else:
                    self.log_result("POST /api/listings/predict", False, "No prediction in response")
            else:
                self.log_result("POST /api/listings/predict", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("POST /api/listings/predict", False, f"Error: {str(e)}")

    def test_request_endpoints(self, listing_id):
        """Test request endpoints"""
        print("\n📋 Testing Request Endpoints...")
        
        if not listing_id:
            self.log_result("Request endpoints", False, "No listing ID available")
            return None

        # First create a receiver user
        receiver_id = f"test-receiver-{int(datetime.now().timestamp())}"
        receiver_token = f"test_receiver_session_{int(datetime.now().timestamp())}"
        
        mongo_script = f"""
        use('test_database');
        var receiverId = '{receiver_id}';
        var receiverToken = '{receiver_token}';
        
        db.users.insertOne({{
            id: receiverId,
            email: 'test.receiver.{int(datetime.now().timestamp())}@example.com',
            name: 'Test Receiver',
            role: 'receiver',
            address: 'Test Receiver Address',
            lat: 40.7589,
            lng: -73.9851,
            created_at: new Date()
        }});
        
        db.user_sessions.insertOne({{
            user_id: receiverId,
            session_token: receiverToken,
            expires_at: new Date(Date.now() + 7*24*60*60*1000),
            created_at: new Date()
        }});
        """
        
        try:
            subprocess.run(['mongosh', '--eval', mongo_script], 
                          capture_output=True, text=True, timeout=30)
        except Exception as e:
            self.log_result("Create receiver user", False, f"Error: {str(e)}")
            return None

        headers = {'Authorization': f'Bearer {receiver_token}', 'Content-Type': 'application/json'}
        
        # Test create request
        request_data = {"listing_id": listing_id}
        request_id = None
        
        try:
            response = requests.post(f"{self.api_url}/requests", 
                                   json=request_data, headers=headers, timeout=10)
            if response.status_code == 200:
                request_response = response.json()
                request_id = request_response.get('id')
                self.log_result("POST /api/requests", True)
            else:
                self.log_result("POST /api/requests", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_result("POST /api/requests", False, f"Error: {str(e)}")

        # Test get requests
        try:
            response = requests.get(f"{self.api_url}/requests", headers=headers, timeout=10)
            if response.status_code == 200:
                requests_data = response.json()
                self.log_result("GET /api/requests", True, f"Found {len(requests_data)} requests")
            else:
                self.log_result("GET /api/requests", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/requests", False, f"Error: {str(e)}")

        return request_id

    def test_driver_endpoints(self, request_id):
        """Test driver endpoints"""
        print("\n🚚 Testing Driver Endpoints...")
        
        if not request_id:
            self.log_result("Driver endpoints", False, "No request ID available")
            return

        # Create a driver user
        driver_id = f"test-driver-{int(datetime.now().timestamp())}"
        driver_token = f"test_driver_session_{int(datetime.now().timestamp())}"
        
        mongo_script = f"""
        use('test_database');
        var driverId = '{driver_id}';
        var driverToken = '{driver_token}';
        
        db.users.insertOne({{
            id: driverId,
            email: 'test.driver.{int(datetime.now().timestamp())}@example.com',
            name: 'Test Driver',
            role: 'driver',
            address: 'Test Driver Address',
            lat: 40.7505,
            lng: -73.9934,
            created_at: new Date()
        }});
        
        db.user_sessions.insertOne({{
            user_id: driverId,
            session_token: driverToken,
            expires_at: new Date(Date.now() + 7*24*60*60*1000),
            created_at: new Date()
        }});
        """
        
        try:
            subprocess.run(['mongosh', '--eval', mongo_script], 
                          capture_output=True, text=True, timeout=30)
        except Exception as e:
            self.log_result("Create driver user", False, f"Error: {str(e)}")
            return

        headers = {'Authorization': f'Bearer {driver_token}', 'Content-Type': 'application/json'}
        
        # Test get available drivers
        try:
            response = requests.get(f"{self.api_url}/drivers", timeout=10)
            if response.status_code == 200:
                drivers = response.json()
                self.log_result("GET /api/drivers", True, f"Found {len(drivers)} drivers")
            else:
                self.log_result("GET /api/drivers", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/drivers", False, f"Error: {str(e)}")

        # Test get deliveries
        try:
            response = requests.get(f"{self.api_url}/deliveries", headers=headers, timeout=10)
            if response.status_code == 200:
                deliveries = response.json()
                self.log_result("GET /api/deliveries", True, f"Found {len(deliveries)} deliveries")
            else:
                self.log_result("GET /api/deliveries", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/deliveries", False, f"Error: {str(e)}")

    def test_impact_endpoints(self):
        """Test impact statistics endpoints"""
        print("\n📊 Testing Impact Endpoints...")
        
        # Test global impact stats
        try:
            response = requests.get(f"{self.api_url}/impact/stats", timeout=10)
            if response.status_code == 200:
                stats = response.json()
                self.log_result("GET /api/impact/stats", True, f"Stats: {stats}")
            else:
                self.log_result("GET /api/impact/stats", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/impact/stats", False, f"Error: {str(e)}")

        # Test user impact stats
        try:
            response = requests.get(f"{self.api_url}/impact/user/{self.user_id}", timeout=10)
            if response.status_code == 200:
                user_stats = response.json()
                self.log_result("GET /api/impact/user/{user_id}", True, f"User stats: {user_stats}")
            else:
                self.log_result("GET /api/impact/user/{user_id}", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /api/impact/user/{user_id}", False, f"Error: {str(e)}")

    def cleanup_test_data(self):
        """Clean up test data from MongoDB"""
        print("\n🧹 Cleaning up test data...")
        
        mongo_script = """
        use('test_database');
        db.users.deleteMany({email: /test\\.user\\./});
        db.users.deleteMany({email: /test\\.receiver\\./});
        db.users.deleteMany({email: /test\\.driver\\./});
        db.user_sessions.deleteMany({session_token: /test_session/});
        db.user_sessions.deleteMany({session_token: /test_receiver_session/});
        db.user_sessions.deleteMany({session_token: /test_driver_session/});
        db.food_listings.deleteMany({title: /Test Food Donation/});
        db.requests.deleteMany({receiver_name: /Test Receiver/});
        db.deliveries.deleteMany({driver_id: /test-driver/});
        print('Test data cleaned up');
        """
        
        try:
            subprocess.run(['mongosh', '--eval', mongo_script], 
                          capture_output=True, text=True, timeout=30)
            self.log_result("Cleanup test data", True)
        except Exception as e:
            self.log_result("Cleanup test data", False, f"Error: {str(e)}")

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting FoodMatch API Tests...")
        print(f"Testing against: {self.base_url}")
        
        # Setup
        if not self.setup_test_user():
            print("❌ Failed to setup test user, aborting tests")
            return False

        # Run tests
        self.test_auth_endpoints()
        listing_id = self.test_listing_endpoints()
        self.test_ai_prediction()
        request_id = self.test_request_endpoints(listing_id)
        self.test_driver_endpoints(request_id)
        self.test_impact_endpoints()
        
        # Cleanup
        self.cleanup_test_data()
        
        # Results
        print(f"\n📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"Success Rate: {success_rate:.1f}%")
        
        return success_rate >= 80

def main():
    tester = FoodMatchAPITester()
    success = tester.run_all_tests()
    
    # Save detailed results
    results = {
        "timestamp": datetime.now().isoformat(),
        "total_tests": tester.tests_run,
        "passed_tests": tester.tests_passed,
        "success_rate": (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0,
        "test_details": tester.test_results
    }
    
    with open('/app/test_reports/backend_test_results.json', 'w') as f:
        json.dump(results, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())