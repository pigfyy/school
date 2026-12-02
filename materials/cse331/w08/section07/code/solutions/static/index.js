// ---------------- element refs ----------------

const numberInput = document.getElementById('number-input');
const addBtn = document.getElementById('add-btn');
const containsBtn = document.getElementById('contains-btn');    // SOL: should be contains-btn
const removeBtn = document.getElementById('remove-btn');
const messageEl = document.getElementById('message');
const numberSet = document.getElementById('number-set');

// ---------------- helpers to modify the html ----------------

function showMessage(msg) {
    messageEl.textContent = msg || '';
}

function renderSet(data) {
    const items = JSON.parse(data)

    numberSet.textContent = '';
    const listEl = document.createElement('ul');
    for (let i = 0; i < items.length; i++) {
        const itemEl = document.createElement('li');
        itemEl.textContent = items[i];
        listEl.appendChild(itemEl);
    }
    numberSet.appendChild(listEl);
}

// ---------------- actions ----------------

async function doAdd() {
    const number = numberInput.value.trim();    // SOL: should be named number so that it has the correct name in the payload
    if (!number) {
        showMessage('Number is required.');
        return;
    }

    let data;
    try {
        const resp = await fetch('/api/add', {  // SOL: Should be api/add not api/addNumber
            method: 'POST',
            body: new URLSearchParams({number})
        });
        data = await resp.json();
    } catch (err) {
        showMessage('Could not reach server: ' + err);
        return;
    }

    if (data && data.status === 'ERROR') {
        showMessage(data.message || 'Could not add number.');
        return;
    }

    showMessage('Added "' + number + '".');
    renderSet(data.set);
    numberInput.value = '';
}

async function doRemove() {
    const number = numberInput.value.trim();
    if (!number) {
        showMessage('Number is required.');
        return;
    }

    let data;
    try {
        const resp = await fetch('/api/remove', {
            method: 'POST',
            body: new URLSearchParams({number})
        });
        data = await resp.json();
    } catch (err) {
        showMessage('Could not reach server: ' + err);
        return;
    }

    if (data && data.status === 'ERROR') {
        showMessage(data.message || 'Could not remove number.');
        return;
    }

    showMessage('Removed "' + number + '".');
    renderSet(data.set);
    numberInput.value = '';
}

async function doContains() {
    const number = numberInput.value.trim();
    if (!number) {
        showMessage('Number is required.');
        return;
    }

    let data;
    try {
        const resp = await fetch('/api/contains', {
            method: 'POST',                             // SOL: Should be POST request not GET
            body: new URLSearchParams({number})
        });
        data = await resp.json();
    } catch (err) {
        showMessage('Could not reach server: ' + err);
        return;
    }

    if (data && data.status === 'ERROR') {
        showMessage(data.message || 'Error checking if number is contained.');
        return;
    }

    showMessage(data.contained)
    numberInput.value = '';
}

// ---------------- event wiring ----------------

addBtn.addEventListener('click', doAdd);
removeBtn.addEventListener('click', doRemove);
containsBtn.addEventListener('click', doContains);  // SOL: Need to add the event listener for contains
