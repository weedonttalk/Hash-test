// Простий симетричний "шифр" для зберігання об'єктів у LocalStorage: XOR + base64
// Паролі при цьому додатково хешуються (SHA-256), щоб навіть після дешифрування
// не можна було відновити вихідний пароль.

const SECRET_KEY = "mySecretKey123";
const USERS_PREFIX = "user_";

function xorEncrypt(str, key = SECRET_KEY) {
    const keyLen = key.length;
    let result = "";
    for (let i = 0; i < str.length; i++) {
        const charCode = str.charCodeAt(i) ^ key.charCodeAt(i % keyLen);
        result += String.fromCharCode(charCode);
    }
    return btoa(result); // base64
}

function xorDecrypt(encoded, key = SECRET_KEY) {
    try {
        const decoded = atob(encoded);
        const keyLen = key.length;
        let result = "";
        for (let i = 0; i < decoded.length; i++) {
            const charCode = decoded.charCodeAt(i) ^ key.charCodeAt(i % keyLen);
            result += String.fromCharCode(charCode);
        }
        return result;
    } catch (e) {
        console.error("Помилка дешифрування:", e);
        return "";
    }
}

// Хешування пароля за допомогою Web Crypto API (SHA-256)
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
    return hashHex;
}

// Робота з LocalStorage
function saveUser(user) {
    const json = JSON.stringify(user);
    const encrypted = xorEncrypt(json);
    const id = USERS_PREFIX + Date.now();
    localStorage.setItem(id, encrypted);
}

// Повертає масив об'єктів { key, user }
function getAllUsers() {
    const records = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(USERS_PREFIX)) {
            const encrypted = localStorage.getItem(key);
            const decrypted = xorDecrypt(encrypted || "");
            try {
                const obj = JSON.parse(decrypted);
                records.push({ key, user: obj });
            } catch (e) {
                console.error("Неможливо розпарсити користувача з ключем", key);
            }
        }
    }
    return records;
}

// Валідація пароля при реєстрації
function updatePasswordPanel(value) {
    const rules = {
        length: value.length >= 8,
        upper: /[A-Z]/.test(value),
        lower: /[a-z]/.test(value),
        digit: /\d/.test(value),
        special: /[\W_]/.test(value),
    };

    Object.keys(rules).forEach(rule => {
        const li = document.querySelector(`.password-panel li[data-rule="${rule}"]`);
        if (!li) return;
        li.classList.toggle("valid", rules[rule]);
        li.classList.toggle("invalid", !rules[rule]);
    });
}

// Ініціалізація сторінок після завантаження DOM
document.addEventListener("DOMContentLoaded", () => {
    initTabs();
    initLoginPage();
    initAdminPage();
    initUserPage();
});

function initTabs() {
    const tabButtons = document.querySelectorAll(".tab-button");
    const tabContents = document.querySelectorAll(".tab-content");
    if (!tabButtons.length) return;

    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const tab = btn.getAttribute("data-tab");
            tabButtons.forEach(b => b.classList.toggle("active", b === btn));
            tabContents.forEach(c => c.classList.toggle("active", c.id === `tab-${tab}`));
        });
    });
}

function initLoginPage() {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const showLoginPassword = document.getElementById("showLoginPassword");
    const loginPassword = document.getElementById("loginPassword");
    const regPassword = document.getElementById("regPassword");

    if (showLoginPassword && loginPassword) {
        showLoginPassword.addEventListener("change", e => {
            loginPassword.type = e.target.checked ? "text" : "password";
        });
    }

    if (regPassword) {
        regPassword.addEventListener("input", (e) => {
            updatePasswordPanel(e.target.value);
        });
    }

    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            await handleRegister();
        });
    }

    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            await handleLogin();
        });
    }
}

const ADMIN_LOGIN = "weedonttalkagain";
const ADMIN_PASSWORD = "wee123456";

async function handleRegister() {
    const nameInput = document.getElementById("regName");
    const emailInput = document.getElementById("regEmail");
    const passInput = document.getElementById("regPassword");

    let valid = true;

    if (!nameInput.value.trim()) {
        setError(nameInput, "Ім'я не може бути порожнім");
        valid = false;
    } else {
        clearError(nameInput);
    }

    if (!emailInput.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
        setError(emailInput, "Некоректний Email");
        valid = false;
    } else {
        clearError(emailInput);
    }

    const passVal = passInput.value;
    const passRulesOk =
        passVal.length >= 8 &&
        /[A-Z]/.test(passVal) &&
        /[a-z]/.test(passVal) &&
        /\d/.test(passVal) &&
        /[\W_]/.test(passVal);

    if (!passRulesOk) {
        setError(passInput, "Пароль не відповідає вимогам");
        valid = false;
    } else {
        clearError(passInput);
    }

    if (!valid) return;

    const passwordHash = await hashPassword(passVal);

    const user = {
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        passwordHash: passwordHash
    };

    saveUser(user);
    alert("Користувача успішно зареєстровано! Дані збережено у LocalStorage у зашифрованому вигляді, пароль — у вигляді хеша.");

    nameInput.value = "";
    emailInput.value = "";
    passInput.value = "";
    updatePasswordPanel("");
}

async function handleLogin() {
    const identifierInput = document.getElementById("loginIdentifier");
    const passwordInput = document.getElementById("loginPassword");
    const isAdminCheckbox = document.getElementById("isAdminLogin");

    const identifier = identifierInput.value.trim();
    const password = passwordInput.value;

    let valid = true;

    if (!identifier) {
        setError(identifierInput, "Поле не може бути порожнім");
        valid = false;
    } else {
        clearError(identifierInput);
    }

    if (!password) {
        setError(passwordInput, "Введіть пароль");
        valid = false;
    } else {
        clearError(passwordInput);
    }

    if (!valid) return;

    if (isAdminCheckbox && isAdminCheckbox.checked) {
        // логін як адміністратор
        if (identifier === ADMIN_LOGIN && password === ADMIN_PASSWORD) {
            sessionStorage.setItem("isAdmin", "true");
            alert("Вхід як адміністратор успішний");
            window.location.href = "admin.html";
        } else {
            setError(passwordInput, "Невірний логін або пароль адміністратора");
        }
    } else {
        // логін як звичайний користувач
        const records = getAllUsers();
        const passwordHash = await hashPassword(password);
        const found = records.find(rec =>
            rec.user.email === identifier && rec.user.passwordHash === passwordHash
        );
        if (found) {
            sessionStorage.setItem("currentUser", JSON.stringify(found.user));
            alert("Вхід як користувач успішний");
            window.location.href = "user.html";
        } else {
            setError(passwordInput, "Користувача не знайдено або пароль невірний");
        }
    }
}

function setError(input, message) {
    input.classList.add("invalid");
    input.classList.remove("valid");
    const small = input.nextElementSibling;
    if (small && small.tagName.toLowerCase() === "small") {
        small.textContent = message;
    }
}

function clearError(input) {
    input.classList.remove("invalid");
    input.classList.add("valid");
    const small = input.nextElementSibling;
    if (small && small.tagName.toLowerCase() === "small") {
        small.textContent = "";
    }
}

function initAdminPage() {
    const tableBody = document.getElementById("usersTableBody");
    const logoutBtn = document.getElementById("logoutAdmin");

    if (!tableBody) return;

    const isAdmin = sessionStorage.getItem("isAdmin") === "true";
    if (!isAdmin) {
        alert("Немає доступу. Авторизуйтеся як адміністратор.");
        window.location.href = "index.html";
        return;
    }

    renderUsersTable();

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            sessionStorage.removeItem("isAdmin");
            window.location.href = "index.html";
        });
    }
}

function renderUsersTable() {
    const tableBody = document.getElementById("usersTableBody");
    if (!tableBody) return;

    const records = getAllUsers();
    tableBody.innerHTML = "";

    if (!records.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.textContent = "Користувачів ще не зареєстровано.";
        row.appendChild(cell);
        tableBody.appendChild(row);
        return;
    }

    records.forEach((rec, index) => {
        const { key, user } = rec;
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${user.name}</td>
            <td>${user.email}</td>
            <td>●●●●● (захищено)</td>
            <td><button class="secondary-button" data-reset="${key}">Скинути пароль</button></td>
        `;
        tableBody.appendChild(row);
    });

    tableBody.querySelectorAll("button[data-reset]").forEach(btn => {
        btn.addEventListener("click", () => {
            const key = btn.getAttribute("data-reset");
            const ok = confirm("Ви впевнені, що хочете скинути пароль (та обліковий запис) цього користувача? Він зможе зареєструватися знову з новим паролем.");
            if (ok) {
                localStorage.removeItem(key);
                renderUsersTable();
            }
        });
    });
}

function initUserPage() {
    const greetingDiv = document.getElementById("userGreeting");
    const logoutUserBtn = document.getElementById("logoutUser");

    if (!greetingDiv) return;

    const userJson = sessionStorage.getItem("currentUser");
    if (!userJson) {
        alert("Спочатку авторизуйтеся як користувач.");
        window.location.href = "index.html";
        return;
    }

    try {
        const user = JSON.parse(userJson);
        greetingDiv.textContent = `Ласкаво просимо, ${user.name} (${user.email})! Ваш пароль збережено у вигляді хеша, тому ніхто не може його побачити, навіть адміністратор.`;
    } catch (e) {
        console.error("Помилка читання даних користувача:", e);
    }

    if (logoutUserBtn) {
        logoutUserBtn.addEventListener("click", () => {
            sessionStorage.removeItem("currentUser");
            window.location.href = "index.html";
        });
    }
}
