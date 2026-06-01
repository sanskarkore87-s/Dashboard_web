// ==========================================
// 1. FIREBASE INITIALIZATION (DIRECT/COMPAT MODE)
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyB2LeSvw9HmMMdepyfuuuabzKTZckHXanM",
  authDomain: "dashboard-restaurant-web.firebaseapp.com",
  databaseURL: "https://dashboard-restaurant-web-default-rtdb.firebaseio.com",
  projectId: "dashboard-restaurant-web",
  storageBucket: "dashboard-restaurant-web.firebasestorage.app",
  messagingSenderId: "374663223236",
  appId: "1:374663223236:web:05a48ee91640a6b41fb691"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();
console.log("Firebase Connected Successfully! ✅");
// ==========================================
// 1.5 ADMIN SECURITY LOCK 🔒
// ==========================================
const auth = firebase.auth();

auth.onAuthStateChanged((user) => {
    if (user) {
        // Check if it's the Admin Email
        if (user.email && user.email.toLowerCase() === "adminparadise@gmail.com") {
            console.log("Welcome Boss! Admin Access Granted.");
        } else {
            // Agar koi normal user admin page pe aa jaye
            alert("Access Denied! You are not authorized as Admin.");
            auth.signOut().then(() => {
                window.location.href = "index.html"; // Wapas customer page pe phek do
            });
        }
    } else {
        // Agar bina login kiye aaye
        window.location.href = "login.html";
    }
});

// ==========================================
// 2. SPA NAVIGATION LOGIC (Tab Switching)
// ==========================================
const navItems = {
    'nav-dashboard': 'section-dashboard',
    'nav-live-orders': 'section-live-orders',
    'nav-menu': 'section-menu',
    'nav-settings': 'section-settings'
};

for (let navId in navItems) {
    const navBtn = document.getElementById(navId);
    if(navBtn) {
        navBtn.addEventListener('click', function() {
            Object.keys(navItems).forEach(id => {
                const el = document.getElementById(id);
                if(el) el.classList.remove('active');
            });
            Object.values(navItems).forEach(id => {
                const sec = document.getElementById(id);
                if(sec) sec.style.display = 'none';
            });
            
            this.classList.add('active');
            document.getElementById(navItems[navId]).style.display = 'block';
        });
    }
}

// ==========================================
// 3. DASHBOARD LOGIC (Stats by Date)
// ==========================================
const totalSalesEl = document.getElementById('totalSales');
const totalOrdersEl = document.getElementById('totalOrders');
const orderTableBody = document.getElementById('orderTableBody');
const dateInput = document.getElementById('orderDate');
const fetchBtn = document.getElementById('fetchDataBtn');

if(dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;
}

async function fetchOrdersByDate(selectedDate) {
    if(!orderTableBody) return;
    orderTableBody.innerHTML = "<tr><td colspan='4'>Fetching from database...</td></tr>";
    
    try {
        const querySnapshot = await db.collection("live_orders").get();
        
        let totalRevenue = 0;
        let orderCount = 0;
        let tableHTML = "";

        querySnapshot.forEach((documentSnapshot) => {
            const order = documentSnapshot.data();
            const orderDate = new Date(order.timestamp).toISOString().split('T')[0];
            
            if(orderDate === selectedDate) {
                orderCount++;
                totalRevenue += order.totalAmount || 0;
                tableHTML += `
                    <tr>
                        <td>#${documentSnapshot.id.slice(0, 5).toUpperCase()}</td>
                        <td>${order.customerName || "Unknown"}</td>
                        <td>₹${order.totalAmount || 0}</td>
                        <td><span style="color: ${order.status === 'Completed' ? '#10b981' : '#f59e0b'}; font-weight: bold;">${order.status || "New"}</span></td>
                    </tr>
                `;
            }
        });

        if(orderCount === 0) {
            orderTableBody.innerHTML = "<tr><td colspan='4'>No orders found for this date.</td></tr>";
        } else {
            orderTableBody.innerHTML = tableHTML;
        }
        
        if(totalSalesEl) totalSalesEl.innerText = `₹${totalRevenue}`;
        if(totalOrdersEl) totalOrdersEl.innerText = orderCount;
        
    } catch (error) {
        console.error("Error fetching data: ", error);
        orderTableBody.innerHTML = "<tr><td colspan='4'>Error loading data. Check console.</td></tr>";
    }
}

if(fetchBtn) {
    fetchBtn.addEventListener("click", () => fetchOrdersByDate(dateInput.value));
}

// ==========================================
// 4. LIVE ORDERS LOGIC (Real-time Fetching + OTP)
// ==========================================
const liveOrdersContainer = document.getElementById('live-orders-container');

if (liveOrdersContainer) {
    db.collection("live_orders").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
        if(snapshot.empty) {
            liveOrdersContainer.innerHTML = `<p style="text-align: center; width: 100%; color: #9ca3af;">No live orders right now. Waiting for customers...</p>`;
            return;
        }
        
        let html = '';
        snapshot.forEach(docSnap => {
            const order = docSnap.data();
            const id = docSnap.id;
            const status = order.status || 'Pending';
            
            let itemsHTML = order.items.map(i => `
                <div style="display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 5px; color: #d1d5db;">
                    <span>${i.qty}x ${i.name}</span>
                    <span>₹${i.price * i.qty}</span>
                </div>
            `).join('');

            // UI FIX: "Verify" button ab box ke bahar nahi jayega (flex-box proper sizing)
            let actionsHTML = '';
            if(status === 'Pending') {
                actionsHTML = `
                    <div style="display: flex; gap: 10px; width: 100%; margin-top: 15px;">
                        <button onclick="window.updateOrderStatus('${id}', 'Confirmed')" style="flex:1; background: #10b981; border:none; padding:10px; border-radius:6px; color:white; font-weight:bold; cursor:pointer;">Confirm Order</button>
                        <button onclick="window.updateOrderStatus('${id}', 'Declined')" style="flex:1; background: #ef4444; border:none; padding:10px; border-radius:6px; color:white; font-weight:bold; cursor:pointer;">Decline</button>
                    </div>
                `;
            } else if(status === 'Confirmed') {
                actionsHTML = `
                    <div style="width: 100%; background: #2d2d44; padding: 12px; border-radius: 8px; margin-top: 15px; box-sizing: border-box;">
                        <p style="font-size:12px; color:#a78bfa; margin-bottom:8px; font-weight:bold;">Enter Customer OTP:</p>
                        <div style="display:flex; gap:8px; width: 100%;">
                            <input type="number" id="otp-input-${id}" placeholder="4-Digit" style="flex: 1; min-width: 0; padding:10px; border-radius:6px; border:1px solid #4b5563; background:#0f0f1a; color:white; font-size:16px; box-sizing: border-box;">
                            <button onclick="window.verifyOTP('${id}', ${order.otp})" style="background: #8b5cf6; border:none; padding:10px 15px; border-radius:6px; color:white; font-weight:bold; cursor:pointer; white-space: nowrap;">Verify</button>
                        </div>
                    </div>
                `;
            } else if(status === 'Declined') {
                actionsHTML = `<div style="margin-top:15px; background:rgba(239, 68, 68, 0.2); padding:10px; border-radius:8px;"><p style="color:#ef4444; font-weight:bold; text-align:center; margin:0;">Order Declined ❌</p></div>`;
            } else if(status === 'Completed') {
                actionsHTML = `<div style="margin-top:15px; background:rgba(16, 185, 129, 0.2); padding:10px; border-radius:8px;"><p style="color:#10b981; font-weight:bold; text-align:center; margin:0;">Order Completed ✓</p></div>`;
            }

            html += `
                <div style="background: #1e1e2f; padding: 20px; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.3); border-left: 5px solid ${status === 'Confirmed' ? '#8b5cf6' : (status === 'Completed' ? '#10b981' : (status === 'Declined' ? '#ef4444' : '#f59e0b'))}; color: #ffffff;">
                    
                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px; align-items: center;">
                        <strong style="font-size: 18px;">${order.customerName}</strong>
                        <span style="background: ${order.orderType.includes('Dine') ? '#10b981' : '#f59e0b'}; color: #fff; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: bold;">${order.orderType}</span>
                    </div>
                    
                    <p style="font-size: 13px; margin-bottom: 5px; color: #9ca3af;"><i class="fas fa-phone-alt"></i> ${order.customerPhone}</p>
                    ${order.orderType === 'Home Delivery' ? `<p style="font-size: 13px; margin-bottom: 10px; color: #9ca3af;"><i class="fas fa-map-marker-alt"></i> ${order.address}</p>` : ''}
                    <p style="font-size: 11px; color: #6b7280;"><i class="fas fa-clock"></i> ${new Date(order.timestamp).toLocaleString()}</p>
                    
                    <div style="border-top: 1px dashed #4b5563; border-bottom: 1px dashed #4b5563; padding: 12px 0; margin: 15px 0;">
                        ${itemsHTML}
                    </div>
                    
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <strong style="font-size: 18px; color: #a78bfa;">Total: ₹${order.totalAmount}</strong>
                    </div>
                    
                    ${actionsHTML}
                </div>
            `;
        });
        liveOrdersContainer.innerHTML = html;
    });
}

// Global functions for OTP and Status Updates
window.updateOrderStatus = async function(id, newStatus) {
    if(confirm(`Are you sure you want to ${newStatus} this order?`)) {
        try {
            await db.collection("live_orders").doc(id).update({ status: newStatus });
        } catch (error) {
            console.error("Error updating order:", error);
            alert("Oops! Something went wrong.");
        }
    }
};

window.verifyOTP = async function(id, correctOTP) {
    const inputVal = document.getElementById(`otp-input-${id}`).value;
    if(!inputVal) {
        alert("Please enter the OTP!");
        return;
    }
    
    if(Number(inputVal) === correctOTP) {
        try {
            await db.collection("live_orders").doc(id).update({ status: "Completed" });
            alert("OTP Verified! 🎉 Order marked as Completed.");
        } catch (error) {
            console.error("Error completing order:", error);
        }
    } else {
        alert("Wrong OTP! ❌ Please check the 4-digit code from the customer's phone.");
    }
};

// ==========================================
// 5. MENU MANAGER LOGIC (ADD, SHOW & DELETE)
// ==========================================
const dishNameInput = document.getElementById('dishName');
const dishPriceInput = document.getElementById('dishPrice');
const dishCategoryInput = document.getElementById('dishCategory');
const addDishBtn = document.getElementById('addDishBtn');
const menuListBody = document.getElementById('menuListBody');

if(addDishBtn) {
    addDishBtn.addEventListener('click', async () => {
        const name = dishNameInput.value.trim();
        const price = Number(dishPriceInput.value);
        const category = dishCategoryInput.value;

        if(!name || !price) {
            alert("Bhai, Dish ka naam aur price dono daalna zaroori hai!");
            return;
        }

        addDishBtn.innerText = "Adding..."; 

        try {
            await db.collection("menu_items").add({
                name: name,
                price: price,
                category: category,
                isAvailable: true 
            });
            
            dishNameInput.value = "";
            dishPriceInput.value = "";
            fetchMenu(); 
        } catch (error) {
            console.error("Error adding dish: ", error);
            alert("Kuch error aayi bhai.");
        }
        
        addDishBtn.innerText = "+ Add to Menu"; 
    });
}

function fetchMenu() {
    if(!menuListBody) return;
    menuListBody.innerHTML = "<tr><td colspan='4'>Loading menu from database...</td></tr>";
    
    db.collection("menu_items").get().then((querySnapshot) => {
        if(querySnapshot.empty) {
            menuListBody.innerHTML = "<tr><td colspan='4'>No dishes added yet. Add your first dish!</td></tr>";
            return;
        }

        let tableHTML = "";
        querySnapshot.forEach((documentSnapshot) => {
            const dish = documentSnapshot.data();
            const dishId = documentSnapshot.id; 

            tableHTML += `
                <tr>
                    <td style="font-weight: bold;">${dish.name}</td>
                    <td>${dish.category}</td>
                    <td>₹${dish.price}</td>
                    <td>
                        <button onclick="window.deleteDishItem('${dishId}')" style="background: #ef4444; color: white; border: none; padding: 6px 12px; border-radius: 5px; cursor: pointer; font-weight: bold;">🗑️ Remove</button>
                    </td>
                </tr>
            `;
        });
        menuListBody.innerHTML = tableHTML;
    }).catch((error) => {
        console.error("Error fetching menu: ", error);
        menuListBody.innerHTML = "<tr><td colspan='4'>Error loading menu.</td></tr>";
    });
}

window.deleteDishItem = async function(dishId) {
    if(confirm("Bhai, sach mein yeh dish menu se hatani hai?")) {
        try {
            await db.collection("menu_items").doc(dishId).delete();
            fetchMenu(); 
        } catch (error) {
            console.error("Error deleting dish: ", error);
            alert("Delete nahi hua bhai, console check kar.");
        }
    }
};

fetchMenu();

// ==========================================
// 6. MINDSKYRA DARK MODE LOGIC
// ==========================================
const toggleInput = document.getElementById('darkModeToggle');
const bodyEl = document.body;

if (toggleInput) {
    if (localStorage.getItem('theme') === 'dark') {
        bodyEl.classList.add('dark-mode');
        toggleInput.checked = true;
    }

    toggleInput.addEventListener('change', () => {
        if (toggleInput.checked) {
            bodyEl.classList.add('dark-mode');
            localStorage.setItem('theme', 'dark');
        } else {
            bodyEl.classList.remove('dark-mode');
            localStorage.setItem('theme', 'light');
        }
    });
}
