var CATEGORIES = ['Rent', 'Groceries', 'Transportation', 'Entertainment', 'Books & school', 'Other'];
var STORAGE_KEY = 'budgetwise';

var $ = function (id) { return document.getElementById(id); };
var money = function (n) { return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' }); };
var pad = function (n) { return String(n).padStart(2, '0'); };

function todayString() {
  var d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}


function exampleData() {
  var today = new Date();
  var ym = todayString().slice(0, 7);
  function day(n) { return ym + '-' + pad(Math.min(n, today.getDate())); }
  function item(type, desc, amount, category, d) {
    return { id: 'ex' + Math.random(), example: true, type: type, desc: desc, amount: amount, category: category, date: day(d) };
  }
  return {
    budget: 1100,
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

function loadData() {
  try {
    var saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.entries)) return saved;
  } catch (e) {}
  return exampleData();
}

function saveData() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
}

var data = loadData();
var month = todayString().slice(0, 7);

function entriesThisMonth() {
  return data.entries.filter(function (e) { return e.date.slice(0, 7) === month; });
}


function render() {
  var entries = entriesThisMonth();
  var income = 0, expenses = 0, byCategory = {};

  entries.forEach(function (e) {
    if (e.type === 'income') {
      income += e.amount;
    } else {
      expenses += e.amount;
      byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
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

function renderBudget(expenses) {
  var limit = data.budget;
  var percent = limit > 0 ? Math.round(expenses / limit * 100) : 0;
  var meter = document.querySelector('.meter');
  var status = $('budgetStatus');

  $('budgetInput').value = limit || '';
  $('meterFill').style.width = Math.min(percent, 100) + '%';
  meter.className = 'meter' + (percent > 100 ? ' over' : percent >= 80 ? ' warn' : '');

  if (!limit) {
    $('budgetLine').textContent = 'No limit set yet';
    status.textContent = '';
    return;
  }

  $('budgetLine').textContent = money(expenses) + ' of ' + money(limit) + ' spent (' + percent + '%)';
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

function renderList(entries) {
  var list = $('list');
  list.textContent = '';

  entries
    .slice()
    .sort(function (a, b) { return a.date < b.date ? 1 : -1; })
    .forEach(function (e) {
      var parts = e.date.split('-');
      var dateText = new Date(parts[0], parts[1] - 1, parts[2])
        .toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      var li = document.createElement('li');
      li.className = 'entry';
      li.innerHTML = '<div><div class="name"></div><div class="meta"></div></div>' +
                     '<div class="amt"></div><button type="button">×</button>';
      li.querySelector('.name').textContent = e.desc;
      li.querySelector('.meta').textContent = dateText + ' · ' + e.category;

      var amt = li.querySelector('.amt');
      amt.textContent = (e.type === 'income' ? '+' : '−') + money(e.amount);
      if (e.type === 'income') amt.classList.add('in');

      var del = li.querySelector('button');
      del.setAttribute('aria-label', 'Delete ' + e.desc);
      del.addEventListener('click', function () {
        data.entries = data.entries.filter(function (x) { return x.id !== e.id; });
        saveData();
        render();
      });

      list.appendChild(li);
    });

  $('listEmpty').hidden = entries.length > 0;
}


CATEGORIES.forEach(function (name) {
  var option = document.createElement('option');
  option.value = option.textContent = name;
  $('cat').appendChild(option);
});

$('month').value = month;
$('date').value = todayString();

$('month').addEventListener('change', function (e) {
  if (e.target.value) { month = e.target.value; render(); }
});

// Hide the category when adding income
document.querySelectorAll('input[name="type"]').forEach(function (radio) {
  radio.addEventListener('change', function () {
    $('catField').hidden = document.querySelector('input[name="type"]:checked').value === 'income';
  });
});

$('form').addEventListener('submit', function (e) {
  e.preventDefault();
  var type = document.querySelector('input[name="type"]:checked').value;
  var amount = parseFloat($('amount').value);
  var date = $('date').value;

  if (!(amount > 0)) { $('error').textContent = 'Enter an amount greater than 0.'; return; }
  if (!date) { $('error').textContent = 'Pick a date.'; return; }
  $('error').textContent = '';

  var category = type === 'income' ? 'Income' : $('cat').value;
  data.entries.push({
    id: 'u' + Date.now() + Math.random(),
    type: type,
    desc: $('desc').value.trim() || category,
    amount: Math.round(amount * 100) / 100,
    category: category,
    date: date
  });
  saveData();

  month = date.slice(0, 7);   // jump to the month that was just added to
  $('month').value = month;
  $('desc').value = '';
  $('amount').value = '';
  render();
});

$('saveBudget').addEventListener('click', function () {
  var value = parseFloat($('budgetInput').value);
  data.budget = value > 0 ? value : 0;
  saveData();
  render();
});

$('clearExamples').addEventListener('click', function () {
  data.entries = data.entries.filter(function (e) { return !e.example; });
  saveData();
  render();
});

render();
