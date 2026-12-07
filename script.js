// JavaScript variables and arrays for defining expense categories and application settings.
var CATEGORIES = ['Rent', 'Groceries', 'Transportation', 'Entertainment', 'Books & school', 'Other'];
var STORAGE_KEY = 'budgetwise';
var UNDO_MS = 6000;
var MAX_CENTS = 99999999999; // just under $1 billion

// JavaScript DOM manipulation using getElementById to access HTML elements.
var $ = function (id) { return document.getElementById(id); };
// All amounts are stored as whole cents, so totals never drift.
var money = function (cents) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
};
var pad = function (n) { return String(n).padStart(2, '0'); };

// JavaScript Date object and functions for formatting the current date.
function todayString() {
  var d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

// JavaScript functions and conditionals for validating transaction dates.
function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var p = s.split('-');
  var d = new Date(+p[0], +p[1] - 1, +p[2]);
  return d.getFullYear() === +p[0] && d.getMonth() === +p[1] - 1 && d.getDate() === +p[2];
}


// JavaScript functions, arrays, and objects for creating sample income and expense transactions.
function exampleData() {
  var today = new Date();
  var ym = todayString().slice(0, 7);
  var seq = 0;
  function day(n) { return ym + '-' + pad(Math.min(n, today.getDate())); }
  function item(type, desc, amount, category, d) {
    seq += 1;
    return { id: 'ex' + seq + '-' + Math.random(), created: seq, example: true, type: type, desc: desc,
             cents: Math.round(amount * 100), category: category, date: day(d) };
  }
  return {
    budgetCents: 110000,
    entries: [
      item('income',  'Campus job paycheck', 520,   'Income',         2),
      item('income',  'Campus job paycheck', 520,   'Income',         16),
      item('expense', 'Room rent',           450,   'Rent',           1),
      item('expense', 'Bus pass',            35,    'Transportation', 3),
      item('expense', 'Groceries',           62.4,  'Groceries',      4),
      item('expense', 'Textbook',            84.5,  'Books & school', 6),
      item('expense', 'Movie night',         24,    'Entertainment',  8),
      item('expense', 'Groceries',           48.15, 'Groceries',      11),
      item('expense', 'Streaming service',   15.99, 'Entertainment',  12),
      item('expense', 'Rideshare home',      18.5,  'Transportation', 16),
      item('expense', 'Groceries',           71.9,  'Groceries',      18),
      item('expense', 'Concert ticket',      32,    'Entertainment',  20)
    ]
  };
}

// Turns one saved entry into a safe, current-format entry, or null if it is unusable.
// Also upgrades the old format (dollar "amount") to whole cents.
// JavaScript functions and conditionals for validating and cleaning saved transaction data.
function cleanEntry(e, i) {
  if (!e || typeof e !== 'object') return null;
  if (e.type !== 'income' && e.type !== 'expense') return null;
  if (!validDate(e.date)) return null;

  var cents = typeof e.cents === 'number' ? e.cents : Math.round(parseFloat(e.amount) * 100);
  if (!isFinite(cents) || cents <= 0 || cents > MAX_CENTS) return null;

  var category = e.type === 'income' ? 'Income'
    : (typeof e.category === 'string' && e.category ? e.category : 'Other');
  var desc = typeof e.desc === 'string' && e.desc.trim() ? e.desc.trim().slice(0, 60) : category;

  return {
    id: typeof e.id === 'string' && e.id ? e.id : 'm' + i + '-' + Math.random(),
    created: typeof e.created === 'number' && isFinite(e.created) ? e.created : i,
    example: !!e.example,
    type: e.type,
    desc: desc,
    cents: Math.round(cents),
    category: category,
    date: e.date
  };
}

// JavaScript localStorage and JSON for loading previously saved budget and transaction data.
function loadData() {
  try {
    var saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.entries)) {
      var budget = typeof saved.budgetCents === 'number' ? saved.budgetCents : Math.round(parseFloat(saved.budget) * 100);
      if (!isFinite(budget) || budget < 0) budget = 0;
      return {
        budgetCents: Math.round(budget),
        entries: saved.entries.map(cleanEntry).filter(Boolean)
      };
    }
  } catch (e) {}
  return exampleData();
}

// JavaScript localStorage and JSON for saving transaction and budget data.
function saveData() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
}

var data = loadData();
var month = todayString().slice(0, 7);
var editingId = null;
var undoEntry = null;
var undoTimer = null;

// Lecture 3: JavaScript array methods for determining the next transaction order.
function nextCreated() {
  return data.entries.reduce(function (max, e) { return Math.max(max, e.created); }, Date.now() - 1) + 1;
}

// Lecture 3: JavaScript arrays and functions for filtering transactions by the selected month.
function entriesThisMonth() {
  return data.entries.filter(function (e) { return e.date.slice(0, 7) === month; });
}


// Lecture 3: JavaScript loops, conditionals, and DOM manipulation for calculating and displaying income, expenses, and balance.

function render() {
  var entries = entriesThisMonth();
  var income = 0, expenses = 0, byCategory = {};

  entries.forEach(function (e) {
    if (e.type === 'income') {
      income += e.cents;
    } else {
      expenses += e.cents;
      byCategory[e.category] = (byCategory[e.category] || 0) + e.cents;
    }
  });

  var balance = income - expenses;
  $('income').textContent = money(income);
  $('expenses').textContent = money(expenses);
  $('balance').textContent = money(balance);
  $('balance').className = balance < 0 ? 'neg' : '';
  $('banner').hidden = !data.entries.some(function (e) { return e.example; });

  renderBudget(expenses);
  renderSummary(byCategory, expenses);
  renderList(entries);
}

// The budget input is only filled in on load and after saving, so a half-typed
// value is never wiped by a re-render.
function syncBudgetInput() {
  $('budgetInput').value = data.budgetCents ? String(data.budgetCents / 100) : '';
}

// Lecture 3: JavaScript DOM manipulation for updating the budget progress bar and spending status.
function renderBudget(expenses) {
  var limit = data.budgetCents;
  var percent = limit > 0 ? Math.round(expenses / limit * 100) : 0;
  var meter = $('meter');
  var status = $('budgetStatus');

  $('meterFill').style.width = Math.min(percent, 100) + '%';
  meter.className = 'meter' + (percent > 100 ? ' over' : percent >= 80 ? ' warn' : '');
  meter.setAttribute('aria-valuenow', String(Math.min(percent, 100)));

  if (!limit) {
    $('budgetLine').textContent = 'No limit set yet';
    meter.setAttribute('aria-valuetext', 'No limit set');
    status.textContent = '';
    status.className = '';
    return;
  }

  var line = money(expenses) + ' of ' + money(limit) + ' spent (' + percent + '%)';
  $('budgetLine').textContent = line;
  meter.setAttribute('aria-valuetext', line);

  var left = limit - expenses;
  if (left < 0) {
    status.textContent = money(-left) + ' over budget';
    status.className = 'over-text';
  } else if (percent >= 80) {
    status.textContent = money(left) + ' left, close to your limit';
    status.className = 'warn-text';
  } else {
    status.textContent = money(left) + ' left';
    status.className = 'ok';
  }
}

// Lecture 3: JavaScript array methods and DOM manipulation for displaying spending summaries.
function renderSummary(byCategory, expenses) {
  var list = $('summary');
  list.textContent = '';

  var rows = Object.keys(byCategory)
    .map(function (name) { return { name: name, total: byCategory[name] }; })
    .sort(function (a, b) { return b.total - a.total; });

  rows.forEach(function (row, i) {
    var share = row.total / expenses * 100;
    var li = document.createElement('li');
    li.className = 'summary-item' + (i === 0 ? ' top' : '');
    li.innerHTML = '<div class="summary-row"><strong></strong><span></span></div>' +
                   '<div class="track"><div></div></div>';
    li.querySelector('strong').textContent = row.name;
    li.querySelector('span').textContent = money(row.total) + ' · ' + Math.round(share) + '%';
    li.querySelector('.track div').style.width = share + '%';
    list.appendChild(li);
  });

  $('sumNote').textContent = rows.length
    ? rows[0].name + ' is your biggest category, at ' + Math.round(rows[0].total / expenses * 100) + '% of spending.'
    : 'Add an expense to see your breakdown.';
}

// Lecture 3: JavaScript array sorting and DOM manipulation for displaying transactions.
function renderList(entries) {
  var list = $('list');
  list.textContent = '';

  entries
    .slice()
    // newest date first; entries on the same date show the most recently added first
    .sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return b.created - a.created;
    })
    .forEach(function (e) {
      var parts = e.date.split('-');
      var dateText = new Date(parts[0], parts[1] - 1, parts[2])
        .toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      var li = document.createElement('li');
      li.className = 'entry' + (e.id === editingId ? ' editing' : '');
      li.innerHTML = '<div><div class="name"></div><div class="meta"></div></div>' +
                     '<div class="amt"></div>' +
                     '<button type="button" class="edit">✎</button>' +
                     '<button type="button" class="del">×</button>';
      li.querySelector('.name').textContent = e.desc;
      li.querySelector('.meta').textContent = dateText + ' · ' + e.category;

      var amt = li.querySelector('.amt');
      amt.textContent = (e.type === 'income' ? '+' : '−') + money(e.cents);
      if (e.type === 'income') amt.classList.add('in');

      var edit = li.querySelector('.edit');
      edit.setAttribute('aria-label', 'Edit ' + e.desc);
      edit.addEventListener('click', function () { startEdit(e.id); });

      var del = li.querySelector('.del');
      del.setAttribute('aria-label', 'Delete ' + e.desc);
      del.addEventListener('click', function () { deleteEntry(e.id); });

      list.appendChild(li);
    });

  $('listEmpty').hidden = entries.length > 0;
}


/* ---------- delete + undo ---------- */

function showToast(text) {
  $('toastText').textContent = text;
  $('toast').hidden = false;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideToast, UNDO_MS);
}

function hideToast() {
  clearTimeout(undoTimer);
  $('toast').hidden = true;
  undoEntry = null;
}

// Lecture 3: JavaScript functions and array filtering for deleting transactions.
function deleteEntry(id) {
  var entry = data.entries.filter(function (x) { return x.id === id; })[0];
  if (!entry) return;
  data.entries = data.entries.filter(function (x) { return x.id !== id; });
  if (editingId === id) resetForm();
  saveData();
  render();
  undoEntry = entry;
  showToast('Deleted “' + entry.desc + '”');
}

$('undoBtn').addEventListener('click', function () {
  if (!undoEntry) return;
  data.entries.push(undoEntry);   // keeps its original `created`, so it returns to the same spot
  saveData();
  hideToast();
  render();
});


/* ---------- form: add + edit ---------- */

function setType(type) {
  document.querySelector('input[name="type"][value="' + type + '"]').checked = true;
  $('catField').hidden = type === 'income';
}

function currentType() {
  return document.querySelector('input[name="type"]:checked').value;
}

function resetForm() {
  editingId = null;
  $('desc').value = '';
  $('amount').value = '';
  $('error').textContent = '';
  $('formTitle').textContent = 'Add income or expense';
  $('submitBtn').textContent = 'Add entry';
  $('cancelEdit').hidden = true;
}

// Lecture 3: JavaScript functions and DOM manipulation for editing existing transactions.
function startEdit(id) {
  var e = data.entries.filter(function (x) { return x.id === id; })[0];
  if (!e) return;
  editingId = id;

  setType(e.type);
  $('desc').value = e.desc;
  $('amount').value = (e.cents / 100).toFixed(2);
  $('date').value = e.date;
  if (e.type === 'expense') {
    $('cat').value = CATEGORIES.indexOf(e.category) >= 0 ? e.category : 'Other';
  }
  $('error').textContent = '';
  $('formTitle').textContent = 'Edit entry';
  $('submitBtn').textContent = 'Save changes';
  $('cancelEdit').hidden = false;

  render();
  $('formPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  $('desc').focus();
}

function shiftMonth(delta) {
  var p = month.split('-');
  var d = new Date(+p[0], +p[1] - 1 + delta, 1);
  month = d.getFullYear() + '-' + pad(d.getMonth() + 1);
  $('month').value = month;
  render();
}

// Lecture 3: JavaScript arrays and DOM manipulation for creating category options.
CATEGORIES.forEach(function (name) {
  var option = document.createElement('option');
  option.value = option.textContent = name;
  $('cat').appendChild(option);
});

$('month').value = month;
$('date').value = todayString();
syncBudgetInput();

// Lecture 3: JavaScript event listeners for month selection and navigation.
$('month').addEventListener('change', function (e) {
  if (e.target.value) { month = e.target.value; render(); }
});
$('prevMonth').addEventListener('click', function () { shiftMonth(-1); });
$('nextMonth').addEventListener('click', function () { shiftMonth(1); });

// Hide the category when adding income
document.querySelectorAll('input[name="type"]').forEach(function (radio) {
  radio.addEventListener('change', function () {
    $('catField').hidden = currentType() === 'income';
  });
});

$('cancelEdit').addEventListener('click', function () {
  resetForm();
  render();
});

// Lecture 3: JavaScript form submission, input validation, and conditional statements.
$('form').addEventListener('submit', function (e) {
  e.preventDefault();
  var type = currentType();
  var amount = parseFloat($('amount').value);
  var cents = Math.round(amount * 100);
  var date = $('date').value;

  if (!(cents > 0)) { $('error').textContent = 'Enter an amount greater than 0.'; return; }
  if (cents > MAX_CENTS) { $('error').textContent = 'That amount is too large.'; return; }
  if (!validDate(date)) { $('error').textContent = 'Pick a valid date.'; return; }
  $('error').textContent = '';

  var category = type === 'income' ? 'Income' : $('cat').value;
  var desc = $('desc').value.trim() || category;
  var existing = editingId
    ? data.entries.filter(function (x) { return x.id === editingId; })[0]
    : null;

  if (existing) {
    existing.type = type;
    existing.desc = desc;
    existing.cents = cents;
    existing.category = category;
    existing.date = date;
    existing.example = false;   // once you edit it, it's your entry
  } else {
    data.entries.push({
      id: 'u' + Date.now() + '-' + Math.random(),
      created: nextCreated(),
      type: type,
      desc: desc,
      cents: cents,
      category: category,
      date: date
    });
  }
  saveData();

  month = date.slice(0, 7);   // jump to the month that was just added to
  $('month').value = month;
  resetForm();
  render();
  $('amount').focus();
});

// Lecture 3: JavaScript click events and DOM interaction for saving the monthly budget.
$('saveBudget').addEventListener('click', function () {
  var value = parseFloat($('budgetInput').value);
  var cents = Math.round(value * 100);
  data.budgetCents = cents > 0 && cents <= MAX_CENTS ? cents : 0;
  saveData();
  syncBudgetInput();
  render();
});

$('budgetInput').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { e.preventDefault(); $('saveBudget').click(); }
});

// Lecture 3: JavaScript click events and arrays for removing example transactions.
$('clearExamples').addEventListener('click', function () {
  data.entries = data.entries.filter(function (e) { return !e.example; });
  saveData();
  render();
});

render();
