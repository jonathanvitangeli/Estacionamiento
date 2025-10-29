// history.js - muestra historial y suma total
const HISTORY_KEY = 'parking_history_v1';

function getHistory(){
  const raw = localStorage.getItem(HISTORY_KEY);
  return raw ? JSON.parse(raw) : [];
}

function formatDate(d){
  return new Date(d).toLocaleString();
}

function formatMinutes(mins){
  if(mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs} h` : `${hrs} h ${rem} min`;
}

(function renderHistory(){
  const history = getHistory();
  const tbody = document.querySelector('#historyTable tbody');
  if(!tbody) return;
  tbody.innerHTML = '';
  let total = 0;
  history.forEach(h => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${h.displayPlate || h.basePlate}</td>
      <td>${h.type || 'auto'}</td>
      <td class="small">${formatDate(h.entryAt)}</td>
      <td class="small">${formatDate(h.exitAt)}</td>
      <td class="small">${formatMinutes(h.minutes)}</td>
      <td>${h.fee}</td>
    `;
    tbody.appendChild(tr);
    total += Number(h.fee) || 0;
  });
  const totalEl = document.getElementById('totalSum');
  if(totalEl) totalEl.textContent = total.toFixed(2);
})();
