// Initialize Firebase
firebase.initializeApp({
    apiKey: "AIzaSyB2LeSvw9HmMMdepyfuuuabzKTZckHXanM",
    projectId: "dashboard-restaurant-web"
});
const db = firebase.firestore();
const auth = firebase.auth();

let allDishes = [];
let cart = {};
let currentCategory = 'All';
let loggedInUserId = null;

// ==========================================
// 1. AUTH SYSTEM & PROFILE LOGIC (Naya wala)
// ==========================================
auth.onAuthStateChanged((user) => {
    const authBtn = document.getElementById('auth-btn');
    const profName = document.getElementById('prof-name');
    const profEmail = document.getElementById('prof-email');
    const profPhone = document.getElementById('prof-phone');
    const nameInput = document.getElementById('cust-name');

    if (user) {
        // User logged in hai
        loggedInUserId = user.uid;
        const userName = user.displayName || user.email.split('@')[0];
        
        // Upar ke button ko 'Profile' bana do
        if(authBtn) {
            authBtn.innerHTML = 'Profile <i class="fas fa-user-circle"></i>';
            authBtn.classList.add('logged-in');
        }
        
        // Profile Modal ke andar data daalo
        if(profName) profName.innerText = userName;
        if(profEmail) profEmail.innerHTML = `<i class="fas fa-envelope"></i> ${user.email}`;
        
        // Checkout wale form mein naam auto-fill karo
        if(nameInput) {
            nameInput.value = userName;
            nameInput.setAttribute('readonly', true);
            nameInput.style.background = '#f4f6f9';
        }

        // Background mein past orders aur active orders check karo
        loadPastOrders();
        trackActiveOrder();
    } else {
        // User logged out hai
        loggedInUserId = null;
        if(authBtn) {
            authBtn.innerHTML = 'Login <i class="fas fa-sign-in-alt"></i>';
            authBtn.classList.remove('logged-in');
        }
    }
});

// Jab koi "Profile / Login" button dabaye toh kya hoga?
function handleAuthClick() {
    if (loggedInUserId) {
        // Agar login hai, toh Profile Modal khol do
        document.getElementById('profile-modal').style.display = 'flex';
    } else {
        // Agar login nahi hai, toh Login page pe bhej do
        window.location.href = 'login.html';
    }
}

// Profile Modal band karne ka button
function closeProfile() {
    document.getElementById('profile-modal').style.display = 'none';
}

// Profile Modal ke andar wala Logout button
function logoutUser() {
    auth.signOut().then(() => {
        localStorage.removeItem('active_customer_phone');
        window.location.reload();
    });
}

// ==========================================
// 2. PAST ORDERS FETCH KARNA
// ==========================================
function loadPastOrders() {
    const container = document.getElementById('pastOrdersListGrid');
    if(!loggedInUserId) return;

    db.collection("live_orders").where("userId", "==", loggedInUserId)
    .get()
    .then((snap) => {
        if(snap.empty) {
            container.innerHTML = `<p style="text-align: center; color: #888; font-size: 13px; padding: 20px;">No order history found.</p>`;
            return;
        }

        let ordersArray = [];
        snap.forEach(doc => ordersArray.push(doc.data()));

        // Naye orders upar dikhane ke liye sort kar rahe hain
        ordersArray.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        let html = "";
        ordersArray.forEach(data => {
            // Agar profile mein phone number nahi hai, toh purane order se nikal kar daal do
            if(data.customerPhone && document.getElementById('prof-phone').innerText.includes("Not Linked")) {
                document.getElementById('prof-phone').innerHTML = `<i class="fas fa-phone-alt"></i> ${data.customerPhone}`;
            }

            // Order Status Badge ka color
            let badge = `<span style="color: #f39c12; font-weight:bold; font-size:12px;">${data.status}</span>`;
            if(data.status === 'Completed') badge = `<span style="color: #2ed573; font-weight:bold; font-size:12px;">Completed</span>`;
            if(data.status === 'Declined') badge = `<span style="color: #ff4757; font-weight:bold; font-size:12px;">Declined</span>`;

            // Order ki list HTML
            html += `
            <div style="background: #f8f9fa; border: 1px solid #eee; padding: 12px; border-radius: 8px; margin-bottom: 10px; text-align: left;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                    <span style="font-weight: bold; font-size: 15px;">₹${data.totalAmount}</span>
                    ${badge}
                </div>
                <div style="font-size: 12px; color: #555; line-height: 1.5;">
                    ${data.items.map(i => `${i.qty}x ${i.name}`).join(', ')}
                </div>
                <div style="font-size: 10px; color: #aaa; margin-top: 5px;">${new Date(data.timestamp).toLocaleString()}</div>
            </div>`;
        });
        container.innerHTML = html;
    })
    .catch(err => {
        console.error("Past orders error:", err);
        container.innerHTML = `<p style="text-align: center; color: red;">Error loading orders.</p>`;
    });
}


// ==========================================
// 3. TERA ORIGINAL MENU LOGIC (100% Unchanged)
// ==========================================
function filterMenu(cat) {
    currentCategory = cat;
    document.querySelectorAll('.cat-btn').forEach(btn => {
        btn.classList.remove('active');
        if(btn.innerText.trim().toUpperCase() === cat.toUpperCase()) btn.classList.add('active');
    });
    const filtered = cat === 'All' ? allDishes : allDishes.filter(d => d.category === cat);
    renderMenu(filtered);
}

function renderMenu(dishes) {
    const container = document.getElementById('customerMenuGrid');
    if(dishes.length === 0) { container.innerHTML = `<p style="text-align:center; padding:30px;">No dishes found.</p>`; return; }

    const groupedDishes = {};
    dishes.forEach(item => {
        if (!groupedDishes[item.category]) groupedDishes[item.category] = [];
        groupedDishes[item.category].push(item);
    });

    let finalHTML = '';
    for (const category in groupedDishes) {
        finalHTML += `<div class="category-header"><h3>${category}</h3></div>`;
        finalHTML += groupedDishes[category].map(item => {
            const id = item.id;
            const qty = cart[id] ? cart[id].qty : 0;
            
            let btnHTML = `<button class="add-btn" onclick="updateQty('${id}', 1)">ADD +</button>`;
            if (qty > 0) {
                btnHTML = `<div class="qty-controls"><button class="qty-btn" onclick="updateQty('${id}', -1)">-</button><span style="padding:0 12px;">${qty}</span><button class="qty-btn" onclick="updateQty('${id}', 1)">+</button></div>`;
            }

            return `<div class="food-card">
                <h3 style="font-size: 16px;">${item.name}</h3>
                <p style="font-size: 12px; color: var(--text-muted);">${item.category}</p>
                <div class="food-bottom"><span class="price">₹${item.price}</span><div id="btn-${id}">${btnHTML}</div></div>
            </div>`;
        }).join('');
    }
    container.innerHTML = finalHTML;
}

function updateQty(id, change) {
    cart[id].qty = Math.max(0, cart[id].qty + change);
    filterMenu(currentCategory); 
    
    let total = 0, items = 0;
    for(let key in cart) { total += cart[key].qty * cart[key].price; items += cart[key].qty; }
    
    document.getElementById('cart-count').innerText = items;
    document.getElementById('cart-total').innerText = total;
    document.getElementById('modal-total').innerText = total;
    document.getElementById('cart-bar').style.display = items > 0 ? 'flex' : 'none';
}

function openCheckout() { 
    if (!loggedInUserId) {
        alert("Order place karne ke liye pehle Login karna padega bhai!");
        window.location.href = "login.html";
        return;
    }
    document.getElementById('checkout-modal').style.display = 'flex'; 
}

function closeCheckout() { document.getElementById('checkout-modal').style.display = 'none'; }

function handleTypeChange() {
    document.querySelectorAll('.radio-label').forEach(lbl => lbl.classList.remove('selected'));
    const selectedRadio = document.querySelector('input[name="orderType"]:checked');
    selectedRadio.parentElement.classList.add('selected');
    document.getElementById('address-group').style.display = selectedRadio.value === 'Home Delivery' ? 'block' : 'none';
}

async function submitOrder() {
    const name = document.getElementById('cust-name').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const orderType = document.querySelector('input[name="orderType"]:checked').value;
    const address = document.getElementById('cust-address').value.trim();

    if(!name || !phone) { alert("Please enter Name and Phone Number."); return; }
    if(orderType === 'Home Delivery' && !address) { alert("Please enter Delivery Address."); return; }

    let orderItems = [];
    let grandTotal = 0;
    for(let key in cart) {
        if(cart[key].qty > 0) {
            orderItems.push({ name: cart[key].name, qty: cart[key].qty, price: cart[key].price });
            grandTotal += cart[key].qty * cart[key].price;
        }
    }

    const randomOTP = Math.floor(1000 + Math.random() * 9000);

    const orderData = {
        userId: loggedInUserId,
        customerName: name, 
        customerPhone: phone, 
        orderType: orderType, 
        address: address,
        items: orderItems, 
        totalAmount: grandTotal, 
        status: "Pending", 
        otp: randomOTP, 
        timestamp: new Date().toISOString()
    };

    try {
        document.querySelector('.place-order-btn').innerText = "Placing Order...";
        await db.collection("live_orders").add(orderData);
        localStorage.setItem('active_customer_phone', phone);
        alert("Order Placed Successfully!");
        location.reload(); 
    } catch(e) { console.error(e); alert("Error placing order."); }
}

function trackActiveOrder() {
    if(!loggedInUserId) return;

    db.collection("live_orders").where("userId", "==", loggedInUserId)
    .onSnapshot((snapshot) => {
        const container = document.getElementById('live-tracker-container');
        let activeOrder = null;

        snapshot.forEach(doc => {
            const data = doc.data();
            if(data.status !== 'Completed' && data.status !== 'Declined') {
                activeOrder = data; 
            }
        });

        if(!activeOrder) { container.innerHTML = ''; return; }

        let statusText = "Waiting for Restaurant's Confirmation... ⏳";
        let badgeColor = "var(--primary)";
        
        if(activeOrder.status === 'Confirmed') {
            statusText = "Order Confirmed! Food is being prepared... 🍳";
            badgeColor = "#2ed573"; 
        }

        container.innerHTML = `
            <div class="tracker-card">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <strong>Your Order (${activeOrder.orderType})</strong>
                    <span class="status-badge" style="background: ${badgeColor};">${activeOrder.status.toUpperCase()}</span>
                </div>
                <p style="margin-top:10px; font-size:14px; color: var(--text-muted);">${statusText}</p>
                ${activeOrder.status === 'Confirmed' ? `
                    <p style="margin-top:20px; font-size:12px; text-align:center; font-weight:bold;">Share this OTP with owner when receiving food:</p>
                    <div class="otp-box">${activeOrder.otp}</div>
                ` : ''}
            </div>
        `;
    });
}

// INITIAL MENU LOAD KAREGA (Iske chalte hi loading menu gayab ho jayega)
db.collection("menu_items").get().then((snap) => {
    allDishes = [];
    snap.forEach(doc => {
        const item = doc.data();
        allDishes.push({ id: doc.id, ...item });
        if(!cart[doc.id]) cart[doc.id] = { name: item.name, price: item.price, qty: 0 };
    });
    filterMenu('All');
}).catch(err => {
    console.error(err);
    document.getElementById('customerMenuGrid').innerHTML = "<p style='text-align:center; color:red;'>Error connecting to Firebase.</p>";
});
