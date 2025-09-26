// Test script to create demo users
// Run this in your browser console on the login page

const createTestUsers = async () => {
  const baseURL = 'http://localhost:3001/api';
  
  // Test users to create
  const testUsers = [
    {
      email: 'staff@test.com',
      password: 'password123',
      name: 'Staff User',
      role: 'CASE_MANAGER'
    },
    {
      email: 'client@test.com', 
      password: 'password123',
      name: 'Client User',
      role: 'CLIENT'
    }
  ];

  for (const user of testUsers) {
    try {
      const response = await fetch(`${baseURL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(user)
      });
      
      const result = await response.json();
      
      if (response.ok) {
        console.log(`✅ Created user: ${user.email}`);
      } else {
        console.log(`⚠️ User ${user.email} might already exist:`, result.error);
      }
    } catch (error) {
      console.error(`❌ Error creating ${user.email}:`, error);
    }
  }
  
  console.log('🎉 Test users created! You can now log in with:');
  console.log('Staff: staff@test.com / password123');
  console.log('Client: client@test.com / password123');
};

// Run the function
createTestUsers();



