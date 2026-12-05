
"use strict";

/* =========================================================
   ROOM BOSS — SMART ROOM MANAGER
   Compatible with the supplied index.html
   Database key preserved: roomBossDatabase_v1
   Demo OTP: 123456
========================================================= */

const DB_KEY = "roomBossDatabase_v1";
const THEME_KEY = "roomBossTheme";
const SESSION_KEY = "roomBossSession";

let db;
let editingReceiptId = null;
let expenseChart = null;
let categoryChart = null;
let reportChart = null;
let demoOTP = "123456";
let otpContact = "";

/* =========================
   DEFAULT DATABASE
========================= */

const defaultDatabase = {
    inventory: [
        { id: 1, name: "Potato", category: "Grocery", qty: 5, unit: "KG", minStock: 2 },
        { id: 2, name: "Onion", category: "Grocery", qty: 3, unit: "KG", minStock: 2 },
        { id: 3, name: "Tomato", category: "Vegetables", qty: 2, unit: "KG", minStock: 2 },
        { id: 4, name: "Rice", category: "Grocery", qty: 10, unit: "KG", minStock: 3 },
        { id: 5, name: "Oil", category: "Grocery", qty: 2, unit: "Litre", minStock: 1 }
    ],

    members: [
        { id: 1, name: "Satendra", role: "Room Admin" },
        { id: 2, name: "Shivam", role: "Member" },
        { id: 3, name: "Rajkaushal", role: "Member" }
    ],

    expenses: [],
    receipts: [],

    shopping: [
        { id: 1, name: "Tomato", qty: "2 KG", done: false },
        { id: 2, name: "Cooking Oil", qty: "1 Litre", done: false }
    ],

    activity: [],

    settings: {
        roomName: "ROOM BOSS",
        founder: "Satendra Kumar",
        currency: "₹"
    }
};


/* =========================
   BASIC HELPERS
========================= */

function $(id) {
    return document.getElementById(id);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function localDate() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function money(amount) {
    const currency = db?.settings?.currency || "₹";

    return currency + Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function nextId(array) {
    if (!Array.isArray(array) || array.length === 0) return 1;

    return Math.max(
        0,
        ...array.map(item => Number(item.id) || 0)
    ) + 1;
}

function formatDate(dateString) {
    if (!dateString) return "-";

    const date = new Date(dateString + "T00:00:00");

    if (Number.isNaN(date.getTime())) return dateString;

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function showMessage(message, type = "success") {
    const box = $("messageBox");
    if (!box) return;

    box.textContent = message;
    box.className = `message ${type}`;

    box.classList.remove("hidden");

    clearTimeout(showMessage.timer);

    showMessage.timer = setTimeout(() => {
        box.classList.add("hidden");
    }, 3500);
}

function emptyRow(message, columns = 6) {
    return `<tr><td colspan="${columns}" style="text-align:center;padding:20px;">${escapeHTML(message)}</td></tr>`;
}


/* =========================
   DATABASE LOAD / SAVE
========================= */

function saveDatabase() {
    try {
        localStorage.setItem(DB_KEY, JSON.stringify(db));
        return true;
    } catch (error) {
        console.error("Database save error:", error);
        showMessage("Data save nahi ho paya. Browser storage check karein.", "error");
        return false;
    }
}

function loadDatabase() {
    const saved = localStorage.getItem(DB_KEY);

    if (!saved) {
        db = JSON.parse(JSON.stringify(defaultDatabase));
        saveDatabase();
        return;
    }

    try {
        const parsed = JSON.parse(saved);

        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new Error("Invalid database format");
        }

        db = parsed;

        // Add missing properties without replacing existing records.
        ["inventory", "members", "expenses", "receipts", "shopping", "activity"]
            .forEach(key => {
                if (!Array.isArray(db[key])) db[key] = [];
            });

        db.settings = {
            ...defaultDatabase.settings,
            ...(db.settings || {})
        };

        saveDatabase();

    } catch (error) {
        console.error("Database read error:", error);

        alert(
            "ROOM BOSS database read nahi ho paya. " +
            "Aapka purana data overwrite nahi kiya gaya. " +
            "Backup file se restore karne ki koshish karein."
        );

        db = JSON.parse(JSON.stringify(defaultDatabase));
    }
}


/* =========================
   ACTIVITY HISTORY
========================= */

function addActivity(message) {
    if (!Array.isArray(db.activity)) db.activity = [];

    db.activity.unshift({
        id: nextId(db.activity),
        message,
        date: new Date().toISOString()
    });

    db.activity = db.activity.slice(0, 100);
    saveDatabase();
}


/* =========================
   LOGIN AND DEMO OTP
========================= */

function initializeLogin() {
    const otpForm = $("otpForm");
    const otpArea = $("otpArea");

    if (!otpForm || !otpArea) return;

    otpForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const method = $("loginMethod").value;
        const contact = $("loginContact").value.trim();

        if (!contact) {
            $("loginMessage").textContent = "Mobile number ya email enter karein.";
            return;
        }

        if (method === "mobile" && !/^[0-9]{10}$/.test(contact)) {
            $("loginMessage").textContent = "10 digit mobile number enter karein.";
            return;
        }

        if (method === "email" &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
            $("loginMessage").textContent = "Valid email address enter karein.";
            return;
        }

        otpContact = contact;
        demoOTP = "123456";

        otpArea.classList.remove("hidden");

        $("loginMessage").textContent =
            "Demo OTP: 123456. Yeh real SMS/email nahi hai. Real OTP ke liye backend zaroori hai.";

        $("otpInput").value = "";
        $("otpInput").focus();
    });

    otpArea.addEventListener("submit", function (event) {
        event.preventDefault();

        const enteredOTP = $("otpInput").value.trim();

        if (enteredOTP !== demoOTP) {
            $("loginMessage").textContent = "Incorrect OTP. Demo OTP 123456 hai.";
            return;
        }

        sessionStorage.setItem(SESSION_KEY, JSON.stringify({
            contact: otpContact,
            loginTime: new Date().toISOString()
        }));

        $("loginMessage").textContent = "Login successful!";
        openApplication(otpContact);
    });

    $("logoutBtn")?.addEventListener("click", logout);
}

function openApplication(contact = "Satendra") {
    $("loginScreen")?.classList.add("hidden");
    $("app")?.classList.remove("hidden");

    if ($("loggedInUser")) {
        $("loggedInUser").textContent = contact || "Satendra";
    }

    renderAll();
}

function logout() {
    sessionStorage.removeItem(SESSION_KEY);

    $("app")?.classList.add("hidden");
    $("loginScreen")?.classList.remove("hidden");

    $("otpArea")?.classList.add("hidden");

    if ($("loginMessage")) $("loginMessage").textContent = "";
    if ($("otpInput")) $("otpInput").value = "";

    showMessage("You have been logged out.");
}


/* =========================
   PAGE NAVIGATION
========================= */

function showPage(pageName) {
    const pages = document.querySelectorAll(".page");

    pages.forEach(page => {
        page.classList.remove("active");
    });

    const selectedPage = $(pageName);

    if (!selectedPage || !selectedPage.classList.contains("page")) {
        console.warn("Page not found:", pageName);
        return;
    }

    selectedPage.classList.add("active");

    document.querySelectorAll(".nav-btn[data-page]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageName
        );
    });

    const activeButton = document.querySelector(
        `.nav-btn[data-page="${pageName}"]`
    );

    if ($("pageTitle")) {
        $("pageTitle").textContent =
            activeButton?.textContent.trim() || pageName;
    }

    $("sidebar")?.classList.remove("open");

    if (pageName === "reports") renderReports();
    if (pageName === "receipts") renderReceipts();
    if (pageName === "inventory") renderInventory();
}

function initializeNavigation() {
    document.querySelectorAll(".nav-btn[data-page]").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.page);
        });
    });

    document.querySelectorAll("[data-goto]").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.goto);
        });
    });

    $("openSidebar")?.addEventListener("click", () => {
        $("sidebar")?.classList.add("open");
    });

    $("closeSidebar")?.addEventListener("click", () => {
        $("sidebar")?.classList.remove("open");
    });
}


/* =========================
   THEME
========================= */

function setTheme(theme) {
    document.body.classList.toggle("dark-mode", theme === "dark");
    localStorage.setItem(THEME_KEY, theme);
}

function toggleTheme() {
    const isDark = document.body.classList.contains("dark-mode");
    setTheme(isDark ? "light" : "dark");
}

function initializeTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY) || "light";
    setTheme(savedTheme);

    $("themeToggle")?.addEventListener("click", toggleTheme);
    $("settingsThemeToggle")?.addEventListener("click", toggleTheme);
}


/* =========================
   MEMBER DROPDOWNS
========================= */

function populateMemberDropdowns() {
    const options = db.members.map(member =>
        `<option value="${member.id}">${escapeHTML(member.name)}</option>`
    ).join("");

    ["expenseMember", "receiptMember"].forEach(id => {
        const select = $(id);
        if (!select) return;

        const oldValue = select.value;

        select.innerHTML = options ||
            '<option value="">No members available</option>';

        if (oldValue && [...select.options].some(option => option.value === oldValue)) {
            select.value = oldValue;
        }
    });
}

function getMemberName(memberId) {
    const member = db.members.find(item => String(item.id) === String(memberId));
    return member ? member.name : "Unknown";
}


/* =========================
   INVENTORY
========================= */

function resetInventoryForm() {
    $("inventoryForm")?.reset();

    if ($("itemEditId")) $("itemEditId").value = "";
    if ($("inventoryFormTitle")) $("inventoryFormTitle").textContent = "Add New Item";
    if ($("inventorySubmitBtn")) $("inventorySubmitBtn").textContent = "Add Item";

    $("cancelInventoryEdit")?.classList.add("hidden");
}

function renderInventory() {
    const tbody = $("inventoryTable");
    if (!tbody) return;

    const search = ($("inventorySearch")?.value || "").toLowerCase();

    const items = db.inventory.filter(item =>
        String(item.name).toLowerCase().includes(search) ||
        String(item.category).toLowerCase().includes(search)
    );

    if (!items.length) {
        tbody.innerHTML = emptyRow("No inventory items found.", 6);
        return;
    }

    tbody.innerHTML = items.map(item => {
        const low = Number(item.qty) <= Number(item.minStock);

        return `
            <tr>
                <td><strong>${escapeHTML(item.name)}</strong></td>
                <td>${escapeHTML(item.category)}</td>
                <td>${Number(item.qty)} ${escapeHTML(item.unit)}</td>
                <td>${Number(item.minStock)}</td>
                <td>
                    <span class="status ${low ? "low" : "good"}">
                        ${low ? "Low Stock" : "In Stock"}
                    </span>
                </td>
                <td>
                    <button type="button" class="btn-secondary"
                        data-edit-item="${item.id}">Edit</button>
                    <button type="button" class="btn-danger"
                        data-delete-item="${item.id}">Delete</button>
                </td>
            </tr>
        `;
    }).join("");
}

function initializeInventory() {
    $("inventoryForm")?.addEventListener("submit", event => {
        event.preventDefault();

        const id = $("itemEditId").value;
        const itemData = {
            name: $("itemName").value.trim(),
            category: $("itemCategory").value,
            qty: Number($("itemQty").value),
            unit: $("itemUnit").value,
            minStock: Number($("itemMinStock").value)
        };

        if (!itemData.name || itemData.qty < 0 || itemData.minStock < 0) {
            showMessage("Please enter valid inventory details.", "error");
            return;
        }

        if (id) {
            const item = db.inventory.find(x => String(x.id) === String(id));

            if (item) {
                Object.assign(item, itemData);
                addActivity(`Updated inventory item: ${itemData.name}`);
                showMessage("Inventory item updated.");
            }
        } else {
            db.inventory.push({
                id: nextId(db.inventory),
                ...itemData
            });

            addActivity(`Added inventory item: ${itemData.name}`);
            showMessage("Inventory item added.");
        }

        saveDatabase();
        resetInventoryForm();
        renderAll();
    });

    $("cancelInventoryEdit")?.addEventListener("click", resetInventoryForm);

    $("inventorySearch")?.addEventListener("input", renderInventory);

    $("inventoryTable")?.addEventListener("click", event => {
        const editButton = event.target.closest("[data-edit-item]");
        const deleteButton = event.target.closest("[data-delete-item]");

        if (editButton) {
            const item = db.inventory.find(
                x => String(x.id) === editButton.dataset.editItem
            );

            if (!item) return;

            $("itemEditId").value = item.id;
            $("itemName").value = item.name;
            $("itemCategory").value = item.category;
            $("itemQty").value = item.qty;
            $("itemUnit").value = item.unit;
            $("itemMinStock").value = item.minStock;

            $("inventoryFormTitle").textContent = "Edit Inventory Item";
            $("inventorySubmitBtn").textContent = "Update Item";
            $("cancelInventoryEdit").classList.remove("hidden");

            showPage("inventory");
            $("itemName").focus();
        }

        if (deleteButton) {
            const id = deleteButton.dataset.deleteItem;
            const item = db.inventory.find(x => String(x.id) === id);

            if (!item || !confirm(`Delete ${item.name}?`)) return;

            db.inventory = db.inventory.filter(x => String(x.id) !== id);

            addActivity(`Deleted inventory item: ${item.name}`);
            saveDatabase();
            renderAll();
            showMessage("Inventory item deleted.");
        }
    });
}


/* =========================
   RECEIPT ITEM ROWS
========================= */

function inventoryOptions(selectedId = "") {
    const options = db.inventory.map(item => `
        <option value="${item.id}" ${String(item.id) === String(selectedId) ? "selected" : ""}>
            ${escapeHTML(item.name)}
        </option>
    `).join("");

    return `
        <option value="">Custom Item</option>
        ${options}
    `;
}

function addReceiptRow(item = {}) {
    const tbody = $("receiptItemsBody");
    if (!tbody) return;

    const row = document.createElement("tr");

    row.innerHTML = `
        <td>
            <select class="receipt-item-select">
                ${inventoryOptions(item.itemId || "")}
            </select>
        </td>

        <td>
            <input class="receipt-item-name" type="text"
                placeholder="Item name" value="${escapeHTML(item.name || "")}" required>
        </td>

        <td>
            <input class="receipt-item-qty" type="number"
                min="0.01" step="0.01" value="${item.qty ?? 1}" required>
        </td>

        <td>
            <input class="receipt-item-unit" type="text"
                value="${escapeHTML(item.unit || "Item")}" placeholder="Unit">
        </td>

        <td>
            <input class="receipt-item-rate" type="number"
                min="0" step="0.01" value="${item.rate ?? 0}" required>
        </td>

        <td>
            <span class="receipt-item-amount">${money(item.amount || 0)}</span>
        </td>

        <td>
            <button type="button" class="btn-danger remove-item">×</button>
        </td>
    `;

    tbody.appendChild(row);

    updateReceiptRow(row);
    updateReceiptTotal();
}

function updateReceiptRow(row) {
    if (!row) return;

    const qty = Number(row.querySelector(".receipt-item-qty")?.value || 0);
    const rate = Number(row.querySelector(".receipt-item-rate")?.value || 0);
    const amount = qty * rate;

    const amountElement = row.querySelector(".receipt-item-amount");

    if (amountElement) amountElement.textContent = money(amount);

    row.dataset.amount = String(amount);
}

function updateReceiptTotal() {
    let total = 0;

    document.querySelectorAll("#receiptItemsBody tr").forEach(row => {
        updateReceiptRow(row);
        total += Number(row.dataset.amount || 0);
    });

    if ($("receiptGrandTotal")) {
        $("receiptGrandTotal").textContent = money(total);
    }
}

function getReceiptItems() {
    const rows = [...document.querySelectorAll("#receiptItemsBody tr")];

    return rows.map(row => {
        const selectedId = row.querySelector(".receipt-item-select").value;
        const inventoryItem = db.inventory.find(
            item => String(item.id) === String(selectedId)
        );

        const qty = Number(row.querySelector(".receipt-item-qty").value);
        const rate = Number(row.querySelector(".receipt-item-rate").value);

        return {
            itemId: selectedId ? Number(selectedId) : null,
            name: row.querySelector(".receipt-item-name").value.trim(),
            qty,
            unit: row.querySelector(".receipt-item-unit").value.trim() || "Item",
            rate,
            amount: qty * rate
        };
    }).filter(item => item.name && item.qty > 0 && item.rate >= 0);
}

function resetReceiptForm() {
    editingReceiptId = null;

    $("receiptForm")?.reset();

    if ($("receiptDate")) $("receiptDate").value = localDate();

    if ($("receiptItemsBody")) $("receiptItemsBody").innerHTML = "";

    addReceiptRow();

    if ($("saveReceiptBtn")) $("saveReceiptBtn").textContent = "Save Receipt";
    $("cancelReceiptEdit")?.classList.add("hidden");

    updateReceiptTotal();
}

function getReceiptNumber() {
    const numbers = db.receipts.map(receipt => {
        const match = String(receipt.receiptNo || "").match(/(\d+)$/);
        return match ? Number(match[1]) : 0;
    });

    const next = Math.max(0, ...numbers) + 1;

    return "RB-" + String(next).padStart(4, "0");
}

function getReceiptItemsSafe(receipt) {
    if (Array.isArray(receipt.items) && receipt.items.length) {
        return receipt.items;
    }

    // Compatibility with older receipt records.
    return [{
        itemId: null,
        name: receipt.title || "Expense",
        qty: 1,
        unit: "Item",
        rate: Number(receipt.amount || 0),
        amount: Number(receipt.amount || 0)
    }];
}


/* =========================
   RECEIPT SAVE / EDIT
========================= */

function initializeReceipts() {
    $("receiptDate").value = localDate();

    addReceiptRow();

    $("addReceiptItem")?.addEventListener("click", () => {
        addReceiptRow();
    });

    $("receiptItemsBody")?.addEventListener("change", event => {
        const row = event.target.closest("tr");
        if (!row) return;

        if (event.target.classList.contains("receipt-item-select")) {
            const id = event.target.value;
            const item = db.inventory.find(x => String(x.id) === id);

            if (item) {
                row.querySelector(".receipt-item-name").value = item.name;
                row.querySelector(".receipt-item-unit").value = item.unit;
            }
        }

        updateReceiptTotal();
    });

    $("receiptItemsBody")?.addEventListener("input", event => {
        const row = event.target.closest("tr");
        if (row) updateReceiptTotal();
    });

    $("receiptItemsBody")?.addEventListener("click", event => {
        if (!event.target.classList.contains("remove-item")) return;

        const rows = $("receiptItemsBody").querySelectorAll("tr");

        if (rows.length <= 1) {
            showMessage("At least one bill item is required.", "error");
            return;
        }

        event.target.closest("tr").remove();
        updateReceiptTotal();
    });

    $("receiptForm")?.addEventListener("submit", event => {
        event.preventDefault();

        const items = getReceiptItems();

        if (!items.length) {
            showMessage("Please add at least one valid receipt item.", "error");
            return;
        }

        const total = items.reduce((sum, item) => sum + item.amount, 0);
        const memberId = Number($("receiptMember").value);
        const memberName = getMemberName(memberId);
        const date = $("receiptDate").value || localDate();
        const method = $("receiptMethod").value;

        if (editingReceiptId !== null) {
            const receipt = db.receipts.find(
                x => String(x.id) === String(editingReceiptId)
            );

            if (!receipt) {
                showMessage("Receipt not found.", "error");
                return;
            }

            receipt.items = items;
            receipt.subtotal = total;
            receipt.total = total;
            receipt.amount = total;
            receipt.memberId = memberId;
            receipt.memberName = memberName;
            receipt.method = method;
            receipt.date = date;
            receipt.title = items.map(item => item.name).join(", ");

            // Update linked expense instead of creating another one.
            const linkedExpense = db.expenses.find(
                expense => String(expense.id) === String(receipt.expenseId)
            );

            if (linkedExpense) {
                linkedExpense.title = receipt.title;
                linkedExpense.amount = total;
                linkedExpense.memberId = memberId;
                linkedExpense.memberName = memberName;
                linkedExpense.method = method;
                linkedExpense.date = date;
            }

            addActivity(`Updated receipt ${receipt.receiptNo}`);
            showMessage("Receipt updated successfully.");

        } else {
            const receiptId = nextId(db.receipts);
            const expenseId = nextId(db.expenses);
            const receiptNo = getReceiptNumber();

            const receipt = {
                id: receiptId,
                receiptNo,
                items,
                subtotal: total,
                total,
                amount: total,
                title: items.map(item => item.name).join(", "),
                memberId,
                memberName,
                method,
                date,
                createdAt: new Date().toISOString(),
                expenseId
            };

            const expense = {
                id: expenseId,
                title: receipt.title,
                category: "Receipt",
                amount: total,
                memberId,
                memberName,
                method,
                date,
                receiptId,
                createdAt: new Date().toISOString()
            };

            db.receipts.push(receipt);
            db.expenses.push(expense);

            addActivity(`Created receipt ${receiptNo}`);
            showMessage("Receipt created successfully.");
        }

        saveDatabase();
        resetReceiptForm();
        renderAll();
    });

    $("cancelReceiptEdit")?.addEventListener("click", resetReceiptForm);

    $("receiptSearch")?.addEventListener("input", renderReceipts);

    $("receiptTable")?.addEventListener("click", event => {
        const viewButton = event.target.closest("[data-view-receipt]");
        const editButton = event.target.closest("[data-edit-receipt]");
        const deleteButton = event.target.closest("[data-delete-receipt]");

        if (viewButton) {
            const receipt = findReceipt(viewButton.dataset.viewReceipt);
            if (receipt) openReceiptPreview(receipt);
        }

        if (editButton) {
            const receipt = findReceipt(editButton.dataset.editReceipt);
            if (receipt) editReceipt(receipt);
        }

        if (deleteButton) {
            const receipt = findReceipt(deleteButton.dataset.deleteReceipt);

            if (!receipt || !confirm(`Delete receipt ${receipt.receiptNo}?`)) {
                return;
            }

            db.receipts = db.receipts.filter(
                x => String(x.id) !== String(receipt.id)
            );

            if (receipt.expenseId) {
                db.expenses = db.expenses.filter(
                    x => String(x.id) !== String(receipt.expenseId)
                );
            }

            addActivity(`Deleted receipt ${receipt.receiptNo}`);
            saveDatabase();
            renderAll();
            showMessage("Receipt deleted.");
        }
    });
}

function findReceipt(id) {
    return db.receipts.find(receipt => String(receipt.id) === String(id));
}

function editReceipt(receipt) {
    editingReceiptId = receipt.id;

    showPage("receipts");

    $("receiptDate").value = receipt.date || localDate();
    $("receiptMember").value = String(receipt.memberId || "");
    $("receiptMethod").value = receipt.method || "Cash";

    $("receiptItemsBody").innerHTML = "";

    getReceiptItemsSafe(receipt).forEach(item => {
        addReceiptRow(item);
    });

    $("saveReceiptBtn").textContent = "Update Receipt";
    $("cancelReceiptEdit").classList.remove("hidden");

    updateReceiptTotal();

    window.scrollTo({ top: 0, behavior: "smooth" });
}


/* =========================
   RECEIPT TABLE AND PREVIEW
========================= */

function renderReceipts() {
    const tbody = $("receiptTable");
    if (!tbody) return;

    const search = ($("receiptSearch")?.value || "").toLowerCase();

    const receipts = [...db.receipts].reverse().filter(receipt => {
        const items = getReceiptItemsSafe(receipt);
        const itemNames = items.map(item => item.name).join(" ");

        return (
            String(receipt.receiptNo || "").toLowerCase().includes(search) ||
            String(receipt.memberName || "").toLowerCase().includes(search) ||
            itemNames.toLowerCase().includes(search)
        );
    });

    if (!receipts.length) {
        tbody.innerHTML = emptyRow("No receipts found.", 6);
        return;
    }

    tbody.innerHTML = receipts.map(receipt => {
        const items = getReceiptItemsSafe(receipt);
        const itemNames = items.map(item => item.name).join(", ");
        const total = receipt.total ?? receipt.amount ?? 0;

        return `
            <tr>
                <td><strong>${escapeHTML(receipt.receiptNo || "Receipt")}</strong></td>
                <td>${escapeHTML(itemNames)}</td>
                <td>${escapeHTML(receipt.memberName || getMemberName(receipt.memberId))}</td>
                <td>${formatDate(receipt.date)}</td>
                <td><strong>${money(total)}</strong></td>
                <td>
                    <button type="button" class="btn-secondary"
                        data-view-receipt="${receipt.id}">View</button>
                    <button type="button" class="btn-secondary"
                        data-edit-receipt="${receipt.id}">Edit</button>
                    <button type="button" class="btn-danger"
                        data-delete-receipt="${receipt.id}">Delete</button>
                </td>
            </tr>
        `;
    }).join("");
}

function buildReceiptHTML(receipt) {
    const items = getReceiptItemsSafe(receipt);
    const total = Number(receipt.total ?? receipt.amount ?? 0);

    const itemRows = items.map((item, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(item.name)}</td>
            <td>${Number(item.qty)}</td>
            <td>${escapeHTML(item.unit || "Item")}</td>
            <td>${money(item.rate)}</td>
            <td>${money(item.amount)}</td>
        </tr>
    `).join("");

    const roomName = db.settings.roomName || "ROOM BOSS";
    const founder = db.settings.founder || "Satendra Kumar";

    return `
        <div class="receipt-paper">
            <div class="receipt-brand">
                <h2>${escapeHTML(roomName)}</h2>
                <p>Smart Room Management System</p>
                <h3>PAYMENT RECEIPT</h3>
            </div>

            <div class="receipt-info">
                <p><strong>Receipt No:</strong> ${escapeHTML(receipt.receiptNo || "-")}</p>
                <p><strong>Date:</strong> ${formatDate(receipt.date)}</p>
                <p><strong>Member:</strong> ${escapeHTML(receipt.memberName || getMemberName(receipt.memberId))}</p>
                <p><strong>Payment:</strong> ${escapeHTML(receipt.method || "Cash")}</p>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Item</th>
                        <th>Qty</th>
                        <th>Unit</th>
                        <th>Rate</th>
                        <th>Amount</th>
                    </tr>
                </thead>
                <tbody>${itemRows}</tbody>
            </table>

            <div class="receipt-grand-total">
                <span>Grand Total</span>
                <strong>${money(total)}</strong>
            </div>

            <div class="receipt-thanks">
                <p>Thank you!</p>
                <small>We appreciate your transaction.</small>
            </div>

            <div class="receipt-founder">
                Founder: ${escapeHTML(founder)}
            </div>

            <div class="receipt-powered">
                Powered by ROOM BOSS
            </div>
        </div>
    `;
}

function openReceiptPreview(receipt) {
    $("receiptContent").innerHTML = buildReceiptHTML(receipt);
    $("receiptModal").classList.remove("hidden");
}

function closeReceiptPreview() {
    $("receiptModal")?.classList.add("hidden");
}

function initializeReceiptModal() {
    $("closeReceipt")?.addEventListener("click", closeReceiptPreview);
    $("closeReceiptBottom")?.addEventListener("click", closeReceiptPreview);

    $("receiptModal")?.addEventListener("click", event => {
        if (event.target.id === "receiptModal") closeReceiptPreview();
    });

    $("printReceiptBtn")?.addEventListener("click", () => {
        window.print();
    });
}


/* =========================
   EXPENSES
========================= */

function initializeExpenses() {
    $("expenseDate").value = localDate();

    $("expenseForm")?.addEventListener("submit", event => {
        event.preventDefault();

        const title = $("expenseTitle").value.trim();
        const amount = Number($("expenseAmount").value);

        if (!title || amount <= 0) {
            showMessage("Please enter valid expense details.", "error");
            return;
        }

        const expenseId = nextId(db.expenses);
        const receiptId = nextId(db.receipts);

        const memberId = Number($("expenseMember").value);
        const memberName = getMemberName(memberId);

        const expense = {
            id: expenseId,
            title,
            category: $("expenseCategory").value,
            amount,
            memberId,
            memberName,
            method: $("expenseMethod").value,
            date: $("expenseDate").value || localDate(),
            receiptId,
            createdAt: new Date().toISOString()
        };

        const receipt = {
            id: receiptId,
            receiptNo: getReceiptNumber(),
            title,
            category: expense.category,
            amount,
            total: amount,
            items: [{
                itemId: null,
                name: title,
                qty: 1,
                unit: "Item",
                rate: amount,
                amount
            }],
            memberId,
            memberName,
            method: expense.method,
            date: expense.date,
            expenseId,
            createdAt: new Date().toISOString()
        };

        db.expenses.push(expense);
        db.receipts.push(receipt);

        addActivity(`Added expense: ${title}`);

        saveDatabase();

        $("expenseForm").reset();
        $("expenseDate").value = localDate();

        renderAll();
        showMessage("Expense saved and receipt generated.");
    });

    $("expenseTable")?.addEventListener("click", event => {
        const button = event.target.closest("[data-delete-expense]");
        if (!button) return;

        const expense = db.expenses.find(
            x => String(x.id) === button.dataset.deleteExpense
        );

        if (!expense || !confirm(`Delete expense ${expense.title}?`)) return;

        db.expenses = db.expenses.filter(x => x.id !== expense.id);

        if (expense.receiptId) {
            db.receipts = db.receipts.filter(
                x => String(x.id) !== String(expense.receiptId)
            );
        }

        addActivity(`Deleted expense: ${expense.title}`);
        saveDatabase();
        renderAll();
        showMessage("Expense deleted.");
    });
}

function renderExpenses() {
    const tbody = $("expenseTable");
    if (!tbody) return;

    const expenses = [...db.expenses].reverse();

    if (!expenses.length) {
        tbody.innerHTML = emptyRow("No expenses recorded.", 6);
        return;
    }

    tbody.innerHTML = expenses.map(expense => `
        <tr>
            <td>${escapeHTML(expense.title)}</td>
            <td>${escapeHTML(expense.category)}</td>
            <td>${escapeHTML(expense.memberName || getMemberName(expense.memberId))}</td>
            <td>${formatDate(expense.date)}</td>
            <td><strong>${money(expense.amount)}</strong></td>
            <td>
                <button type="button" class="btn-danger"
                    data-delete-expense="${expense.id}">Delete</button>
            </td>
        </tr>
    `).join("");
}


/* =========================
   MEMBERS
========================= */

function initializeMembers() {
    $("memberForm")?.addEventListener("submit", event => {
        event.preventDefault();

        const name = $("memberName").value.trim();
        const role = $("memberRole").value;

        if (!name) return;

        db.members.push({
            id: nextId(db.members),
            name,
            role
        });

        addActivity(`Added room member: ${name}`);

        saveDatabase();
        $("memberForm").reset();

        renderAll();
        showMessage("Member added successfully.");
    });

    $("membersList")?.addEventListener("click", event => {
        const button = event.target.closest("[data-delete-member]");
        if (!button) return;

        const id = button.dataset.deleteMember;
        const member = db.members.find(x => String(x.id) === id);

        if (!member || !confirm(`Remove ${member.name}?`)) return;

        db.members = db.members.filter(x => String(x.id) !== id);

        addActivity(`Removed room member: ${member.name}`);
        saveDatabase();
        renderAll();
        showMessage("Member removed.");
    });
}

function renderMembers() {
    const container = $("membersList");
    if (!container) return;

    if (!db.members.length) {
        container.innerHTML = "<p>No members available.</p>";
        return;
    }

    container.innerHTML = db.members.map(member => `
        <div class="member-card">
            <div class="user-avatar">${escapeHTML(member.name.charAt(0).toUpperCase())}</div>
            <h3>${escapeHTML(member.name)}</h3>
            <p>${escapeHTML(member.role)}</p>
            <button type="button" class="btn-danger"
                data-delete-member="${member.id}">Remove</button>
        </div>
    `).join("");
}


/* =========================
   SHOPPING LIST
========================= */

function initializeShopping() {
    $("shoppingForm")?.addEventListener("submit", event => {
        event.preventDefault();

        const name = $("shoppingName").value.trim();
        const qty = $("shoppingQty").value.trim();

        if (!name || !qty) return;

        db.shopping.push({
            id: nextId(db.shopping),
            name,
            qty,
            done: false
        });

        addActivity(`Added shopping item: ${name}`);

        saveDatabase();
        $("shoppingForm").reset();

        renderShopping();
        showMessage("Shopping item added.");
    });

    $("shoppingList")?.addEventListener("click", event => {
        const check = event.target.closest("[data-shopping-check]");
        const remove = event.target.closest("[data-shopping-delete]");

        if (check) {
            const item = db.shopping.find(
                x => String(x.id) === check.dataset.shoppingCheck
            );

            if (item) {
                item.done = !item.done;
                saveDatabase();
                renderShopping();
            }
        }

        if (remove) {
            const id = remove.dataset.shoppingDelete;

            db.shopping = db.shopping.filter(x => String(x.id) !== id);

            saveDatabase();
            renderShopping();
            showMessage("Shopping item removed.");
        }
    });

    $("lowStockShoppingBtn")?.addEventListener("click", () => {
        const lowItems = db.inventory.filter(
            item => Number(item.qty) <= Number(item.minStock)
        );

        let added = 0;

        lowItems.forEach(item => {
            const exists = db.shopping.some(
                shopping => shopping.name.toLowerCase() === item.name.toLowerCase()
            );

            if (!exists) {
                db.shopping.push({
                    id: nextId(db.shopping),
                    name: item.name,
                    qty: `${item.minStock + 1} ${item.unit}`,
                    done: false
                });
                added++;
            }
        });

        saveDatabase();
        renderShopping();

        showMessage(
            added ? `${added} low stock item(s) added.` : "No new low stock items to add."
        );
    });
}

function renderShopping() {
    const container = $("shoppingList");
    if (!container) return;

    if (!db.shopping.length) {
        container.innerHTML = "<p>No shopping tasks available.</p>";
        return;
    }

    container.innerHTML = db.shopping.map(item => `
        <div class="shopping-item">
            <label>
                <input type="checkbox" data-shopping-check="${item.id}"
                    ${item.done ? "checked" : ""}>
                <span>${escapeHTML(item.name)} — ${escapeHTML(item.qty)}</span>
            </label>

            <button type="button" class="btn-danger"
                data-shopping-delete="${item.id}">Delete</button>
        </div>
    `).join("");
}


/* =========================
   DASHBOARD
========================= */

function renderDashboard() {
    const totalItems = db.inventory.length;
    const totalMembers = db.members.length;
    const totalExpenses = db.expenses.reduce(
        (sum, expense) => sum + Number(expense.amount || 0), 0
    );

    const lowItems = db.inventory.filter(
        item => Number(item.qty) <= Number(item.minStock)
    );

    $("totalItems").textContent = totalItems;
    $("totalMembers").textContent = totalMembers;
    $("totalExpenses").textContent = money(totalExpenses);
    $("lowStockCount").textContent = lowItems.length;

    const recent = $("recentExpenses");

    if (recent) {
        const expenses = [...db.expenses].sort(
            (a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date)
        ).slice(0, 5);

        recent.innerHTML = expenses.length
            ? expenses.map(expense => `
                <div class="report-row">
                    <span>${escapeHTML(expense.title)}</span>
                    <strong>${money(expense.amount)}</strong>
                </div>
            `).join("")
            : "<p>No recent expenses.</p>";
    }

    const lowContainer = $("dashboardLowStock");

    if (lowContainer) {
        lowContainer.innerHTML = lowItems.length
            ? lowItems.map(item => `
                <div class="report-row">
                    <span>${escapeHTML(item.name)} (${Number(item.qty)} ${escapeHTML(item.unit)})</span>
                    <span class="status low">Low Stock</span>
                </div>
            `).join("")
            : "<p>No low stock items.</p>";
    }

    renderNotifications();
    renderCharts();
}


/* =========================
   CHARTS
========================= */

function monthlyExpenseData(monthCount = 6) {
    const labels = [];
    const values = [];

    for (let i = monthCount - 1; i >= 0; i--) {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        const year = date.getFullYear();
        const month = date.getMonth();

        labels.push(date.toLocaleDateString("en-IN", {
            month: "short",
            year: "2-digit"
        }));

        const total = db.expenses
            .filter(expense => {
                const expenseDate = new Date((expense.date || "") + "T00:00:00");

                return expenseDate.getFullYear() === year &&
                    expenseDate.getMonth() === month;
            })
            .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

        values.push(total);
    }

    return { labels, values };
}

function categoryExpenseData() {
    const totals = {};

    db.expenses.forEach(expense => {
        const category = expense.category || "Other";
        totals[category] = (totals[category] || 0) + Number(expense.amount || 0);
    });

    return {
        labels: Object.keys(totals),
        values: Object.values(totals)
    };
}

function createOrUpdateChart(existingChart, canvas, config) {
    if (!canvas || typeof Chart === "undefined") return existingChart;

    if (existingChart) {
        existingChart.destroy();
    }

    return new Chart(canvas, config);
}

function renderCharts() {
    if (typeof Chart === "undefined") return;

    const monthCount = Number($("expenseChartPeriod")?.value || 6);
    const monthly = monthlyExpenseData(monthCount);
    const category = categoryExpenseData();

    expenseChart = createOrUpdateChart(
        expenseChart,
        $("expenseChart"),
        {
            type: "line",
            data: {
                labels: monthly.labels,
                datasets: [{
                    label: "Expenses",
                    data: monthly.values,
                    borderWidth: 3,
                    tension: 0.35,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        }
    );

    categoryChart = createOrUpdateChart(
        categoryChart,
        $("categoryChart"),
        {
            type: "doughnut",
            data: {
                labels: category.labels.length ? category.labels : ["No expenses"],
                datasets: [{
                    data: category.values.length ? category.values : [1]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        }
    );
}

function initializeCharts() {
    $("expenseChartPeriod")?.addEventListener("change", renderCharts);
}


/* =========================
   REPORTS
========================= */

function renderReports() {
    const expenses = db.expenses;

    const total = expenses.reduce(
        (sum, expense) => sum + Number(expense.amount || 0), 0
    );

    const today = new Date();
    const monthTotal = expenses.filter(expense => {
        const date = new Date((expense.date || "") + "T00:00:00");

        return date.getMonth() === today.getMonth() &&
            date.getFullYear() === today.getFullYear();
    }).reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    $("reportTotal").textContent = money(total);
    $("reportMonthly").textContent = money(monthTotal);
    $("reportAverage").textContent = money(
        expenses.length ? total / expenses.length : 0
    );
    $("reportCount").textContent = expenses.length;

    const memberTotals = {};
    const categoryTotals = {};

    expenses.forEach(expense => {
        const member = expense.memberName || "Unknown";
        const category = expense.category || "Other";

        memberTotals[member] = (memberTotals[member] || 0) + Number(expense.amount || 0);
        categoryTotals[category] = (categoryTotals[category] || 0) + Number(expense.amount || 0);
    });

    $("memberReport").innerHTML = Object.entries(memberTotals).length
        ? Object.entries(memberTotals).map(([name, amount]) => `
            <div class="report-row">
                <span>${escapeHTML(name)}</span>
                <strong>${money(amount)}</strong>
            </div>
        `).join("")
        : "<p>No member expense data.</p>";

    $("categoryReport").innerHTML = Object.entries(categoryTotals).length
        ? Object.entries(categoryTotals).map(([name, amount]) => `
            <div class="report-row">
                <span>${escapeHTML(name)}</span>
                <strong>${money(amount)}</strong>
            </div>
        `).join("")
        : "<p>No category expense data.</p>";

    const monthly = monthlyExpenseData(6);

    reportChart = createOrUpdateChart(
        reportChart,
        $("reportChart"),
        {
            type: "bar",
            data: {
                labels: monthly.labels,
                datasets: [{
                    label: "Monthly Expenses",
                    data: monthly.values,
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        }
    );
}


/* =========================
   ACTIVITY HISTORY
========================= */

function renderActivity() {
    const container = $("activityList");
    if (!container) return;

    if (!db.activity.length) {
        container.innerHTML = "<p>No activity available.</p>";
        return;
    }

    container.innerHTML = db.activity.map(activity => `
        <div class="activity-item">
            <strong>${escapeHTML(activity.message)}</strong>
            <small>${new Date(activity.date).toLocaleString("en-IN")}</small>
        </div>
    `).join("");
}


/* =========================
   NOTIFICATIONS
========================= */

function renderNotifications() {
    const lowItems = db.inventory.filter(
        item => Number(item.qty) <= Number(item.minStock)
    );

    if ($("notificationCount")) {
        $("notificationCount").textContent = lowItems.length;
    }

    if ($("notificationList")) {
        $("notificationList").innerHTML = lowItems.length
            ? lowItems.map(item => `
                <div class="report-row">
                    <span>${escapeHTML(item.name)} is low</span>
                    <strong>${Number(item.qty)} ${escapeHTML(item.unit)}</strong>
                </div>
            `).join("")
            : "<p>No notifications.</p>";
    }
}

function initializeNotifications() {
    $("notificationBtn")?.addEventListener("click", () => {
        $("notificationPanel")?.classList.toggle("hidden");
    });

    $("closeNotifications")?.addEventListener("click", () => {
        $("notificationPanel")?.classList.add("hidden");
    });
}


/* =========================
   SETTINGS
========================= */

function renderSettings() {
    if ($("settingRoomName")) {
        $("settingRoomName").value = db.settings.roomName || "ROOM BOSS";
    }

    if ($("settingFounder")) {
        $("settingFounder").value = db.settings.founder || "Satendra Kumar";
    }

    if ($("settingCurrency")) {
        $("settingCurrency").value = db.settings.currency || "₹";
    }
}

function initializeSettings() {
    renderSettings();

    $("settingsForm")?.addEventListener("submit", event => {
        event.preventDefault();

        db.settings.roomName = $("settingRoomName").value.trim() || "ROOM BOSS";
        db.settings.founder = $("settingFounder").value.trim() || "Satendra Kumar";
        db.settings.currency = $("settingCurrency").value;

        saveDatabase();
        renderAll();

        showMessage("Settings saved successfully.");
    });

    $("resetDataBtn")?.addEventListener("click", () => {
        const confirmed = confirm(
            "Are you sure? This will permanently reset ROOM BOSS data."
        );

        if (!confirmed) return;

        db = JSON.parse(JSON.stringify(defaultDatabase));
        saveDatabase();

        addActivity("Application data was reset.");
        renderAll();

        showMessage("Application data reset.");
    });
}


/* =========================
   BACKUP AND RESTORE
========================= */

function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

function exportCSV(filename, rows) {
    const csv = rows.map(row =>
        row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    downloadFile(
        filename,
        "\uFEFF" + csv,
        "text/csv;charset=utf-8;"
    );
}

function exportInventoryCSV() {
    const rows = [
        ["ID", "Name", "Category", "Quantity", "Unit", "Minimum Stock"],
        ...db.inventory.map(item => [
            item.id,
            item.name,
            item.category,
            item.qty,
            item.unit,
            item.minStock
        ])
    ];

    exportCSV("ROOM-BOSS-Inventory.csv", rows);
}

function exportExpensesCSV() {
    const rows = [
        ["ID", "Title", "Category", "Member", "Date", "Method", "Amount"],
        ...db.expenses.map(expense => [
            expense.id,
            expense.title,
            expense.category,
            expense.memberName,
            expense.date,
            expense.method,
            expense.amount
        ])
    ];

    exportCSV("ROOM-BOSS-Expenses.csv", rows);
}

function initializeBackup() {
    // There are two elements with this ID in the supplied HTML.
    document.querySelectorAll("#exportInventoryBtn").forEach(button => {
        button.addEventListener("click", exportInventoryCSV);
    });

    $("exportExpensesBtn")?.addEventListener("click", exportExpensesCSV);

    $("backupBtn")?.addEventListener("click", () => {
        downloadFile(
            "ROOM-BOSS-Backup.json",
            JSON.stringify(db, null, 2),
            "application/json"
        );

        showMessage("Backup downloaded.");
    });

    $("restoreFile")?.addEventListener("change", async event => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            const restored = JSON.parse(text);

            if (!restored || typeof restored !== "object" ||
                !Array.isArray(restored.inventory) ||
                !Array.isArray(restored.expenses) ||
                !Array.isArray(restored.members)) {
                throw new Error("Invalid backup file");
            }

            if (!confirm("Restore this backup? Current data will be replaced.")) {
                event.target.value = "";
                return;
            }

            db = {
                ...defaultDatabase,
                ...restored,
                settings: {
                    ...defaultDatabase.settings,
                    ...(restored.settings || {})
                },
                inventory: restored.inventory || [],
                expenses: restored.expenses || [],
                members: restored.members || [],
                receipts: restored.receipts || [],
                shopping: restored.shopping || [],
                activity: restored.activity || []
            };

            saveDatabase();
            renderAll();

            showMessage("Backup restored successfully.");

        } catch (error) {
            console.error(error);
            showMessage("Invalid backup file. Restore nahi hua.", "error");
        }

        event.target.value = "";
    });

    $("exportReportBtn")?.addEventListener("click", () => {
        const rows = [
            ["ROOM BOSS EXPENSE REPORT"],
            ["Title", "Category", "Member", "Date", "Amount"],
            ...db.expenses.map(expense => [
                expense.title,
                expense.category,
                expense.memberName,
                expense.date,
                expense.amount
            ])
        ];

        exportCSV("ROOM-BOSS-Report.csv", rows);
    });
}


/* =========================
   FOOTER AND DATE
========================= */

function initializeHeader() {
    if ($("currentDate")) {
        $("currentDate").textContent =
            new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                day: "2-digit",
                month: "long",
                year: "numeric"
            });
    }

    if ($("footerYear")) {
        $("footerYear").textContent = new Date().getFullYear();
    }
}


/* =========================
   RENDER ALL
========================= */

function renderAll() {
    populateMemberDropdowns();

    renderDashboard();
    renderInventory();
    renderExpenses();
    renderReceipts();
    renderMembers();
    renderShopping();
    renderReports();
    renderActivity();
    renderSettings();
}


/* =========================
   APPLICATION START
========================= */

document.addEventListener("DOMContentLoaded", function () {
    loadDatabase();

    initializeHeader();
    initializeLogin();
    initializeNavigation();
    initializeTheme();

    initializeInventory();
    initializeExpenses();
    initializeReceipts();
    initializeReceiptModal();

    initializeMembers();
    initializeShopping();

    initializeCharts();
    initializeNotifications();

    initializeSettings();
    initializeBackup();

    renderAll();

    // Restore the current browser session if already logged in.
    const session = sessionStorage.getItem(SESSION_KEY);

    if (session) {
        try {
            const user = JSON.parse(session);
            openApplication(user.contact || "Satendra");
        } catch {
            sessionStorage.removeItem(SESSION_KEY);
            $("loginScreen")?.classList.remove("hidden");
            $("app")?.classList.add("hidden");
        }
    } else {
        $("loginScreen")?.classList.remove("hidden");
        $("app")?.classList.add("hidden");
    }
});
