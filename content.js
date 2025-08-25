// Добавляем кнопку "Расширенный поиск", если её ещё нет
if (!document.querySelector('#hh-advanced-search-btn')) {
  const button = document.createElement('button');
  button.id = 'hh-advanced-search-btn';
  button.textContent = '🔍 Расширенный поиск';
  button.style.cssText = `
    position: fixed;
    bottom: 100px;
    right: 20px;
    z-index: 100000;
    background: #4c8cff;
    color: white;
    border: none;
    padding: 10px 16px;
    border-radius: 8px;
    font-size: 14px;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    font-family: 'Segoe UI', sans-serif;
    font-weight: 500;
  `;
  button.onclick = createModal;
  document.body.appendChild(button);
}

// Создаём модальное окно
function createModal() {
  if (document.getElementById('hh-modal-overlay')) {
    document.getElementById('hh-modal-overlay').remove();
    return;
  }

  const lastQuery = localStorage.getItem('hh-advanced-search-query') || 'Системный аналитик';

  const overlay = document.createElement('div');
  overlay.id = 'hh-modal-overlay';
  overlay.innerHTML = `
    <div id="hh-modal">
      <div id="hh-modal-header">
        <h3>🔍 Расширенный поиск вакансий <span id="progress"></span></h3>
        <button id="hh-modal-close">&times;</button>
      </div>
      <div id="hh-modal-body">
        <p class="subtitle">Найдено: <strong id="hh-count">0</strong></p>

        <div class="filters">
          <div class="filter-group">
            <label>Ключевые слова (через запятую)</label>
            <input type="text" placeholder="Системный аналитик, Data Analyst..." id="searchQuery" value="${lastQuery}">
          </div>
          <div class="filter-group">
            <label>Исключить слова (через запятую)</label>
            <input type="text" placeholder="пример: стажёр, junior" id="excludeKeywords">
          </div>
          <div class="filter-group">
            <label>Город</label>
            <input type="text" placeholder="Москва, Екатеринбург..." id="areaFilter">
          </div>
          <div class="filter-group">
            <label>Доход от</label>
            <input type="number" placeholder="100000" id="salaryFrom">
          </div>
          <div class="filter-group">
            <label>Доход до</label>
            <input type="number" placeholder="300000" id="salaryTo">
          </div>
          <div class="filter-group">
            <label>Откликов от</label>
            <input type="number" placeholder="10" id="responsesFrom">
          </div>
          <div class="filter-group">
            <label>Откликов до</label>
            <input type="number" placeholder="100" id="responsesTo">
          </div>
          <div class="filter-group">
            <label>Формат работы</label>
            <select id="workFormatFilter">
              <option value="">Любой</option>
              <option value="REMOTE">Удалённо</option>
              <option value="ON_SITE">В офисе</option>
              <option value="HYBRID">Гибрид</option>
            </select>
          </div>
          <div class="filter-group">
            <label>Публикация за дней</label>
            <select id="daysFilter">
              <option value="">Любая</option>
              <option value="1">1 день</option>
              <option value="3">3 дня</option>
              <option value="7">7 дней</option>
              <option value="14">14 дней</option>
              <option value="30">30 дней</option>
            </select>
          </div>
          <div class="filter-group">
            <label>Сопроводительное письмо</label>
            <select id="letterFilter">
              <option value="">Не важно</option>
              <option value="required">Требуется</option>
              <option value="not_required">Не требуется</option>
            </select>
          </div>
          <div class="filter-group">
            <label>Сортировка</label>
            <select id="sortOrder">
              <option value="">По релевантности</option>
              <option value="responses_desc">Отклики: по убыванию</option>
              <option value="responses_asc">Отклики: по возрастанию</option>
            </select>
          </div>
          <div class="filter-group" style="grid-column: span 2;">
            <span class="clear-filters" id="clearFilters">Очистить фильтры</span>
          </div>
        </div>

        <div id="hh-vacancies" class="vacancy-list"></div>
        <div id="hh-no-results" class="no-results" style="display: none;">
          По вашим критериям вакансии не найдены.
        </div>
      </div>
      <div id="hh-modal-footer">
        <button id="hh-load-btn">Загрузить вакансии</button>
        <button id="hh-close-btn">Закрыть</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const modal = document.getElementById('hh-modal-overlay');
  const loadBtn = document.getElementById('hh-load-btn');
  const closeBtn = document.getElementById('hh-close-btn');
  const modalClose = document.getElementById('hh-modal-close');
  const progress = document.getElementById('progress');
  let allVacancies = [];

  // === Загрузка всех вакансий с пагинацией ===
  async function loadAllVacancies() {
    const limit = 200;
    const baseUrl = 'https://krasnoyarsk.hh.ru/shards/vacancy/search';
    const query = document.getElementById('searchQuery').value.trim() || 'Системный аналитик';
    const urlParams = new URLSearchParams({ text: query, area: 113, limit, page: 0 });

    let allVacancies = [];
    try {
      localStorage.setItem('hh-advanced-search-query', query);

      const firstResponse = await fetch(`${baseUrl}?${urlParams.toString()}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });

      if (!firstResponse.ok) throw new Error(`Ошибка сети: ${firstResponse.status}`);

      const firstData = await firstResponse.json();
      const totalVacancies = firstData.searchCounts?.value || 0;
      allVacancies = allVacancies.concat(firstData.vacancySearchResult?.vacancies || []);

      const totalPages = Math.ceil(totalVacancies / limit);

      for (let page = 1; page < totalPages; page++) {
        urlParams.set('page', page);
        await new Promise(r => setTimeout(r, 3000));

        const response = await fetch(`${baseUrl}?${urlParams.toString()}`, { method: 'GET', headers: { 'Accept': 'application/json' } });
        if (!response.ok) continue;
        const data = await response.json();
        allVacancies = allVacancies.concat(data.vacancySearchResult?.vacancies || []);
        progress.textContent = `${(page * 100) / totalPages}%`;
      }

      const seenIds = new Set();
      return allVacancies.filter(v => {
        if (seenIds.has(v.vacancyId)) return false;
        seenIds.add(v.vacancyId);
        return true;
      });

    } catch (err) {
      console.error(err);
      alert('Не удалось загрузить вакансии.');
      return allVacancies;
    }
  }

  // === Фильтрация ===
  function applyFilters() {
    const includeKeywords = (document.getElementById('searchQuery').value || '').toLowerCase();
    const excludeKeywords = (document.getElementById('excludeKeywords').value || '').toLowerCase().split(',').map(w => w.trim()).filter(Boolean);
    const areaFilterVal = (document.getElementById('areaFilter').value || '').toLowerCase();
    const salaryFromVal = +document.getElementById('salaryFrom').value || null;
    const salaryToVal = +document.getElementById('salaryTo').value || null;
    const responsesFromVal = +document.getElementById('responsesFrom').value || null;
    const responsesToVal = +document.getElementById('responsesTo').value || null;
    const workFormatVal = document.getElementById('workFormatFilter').value;
    const daysVal = +document.getElementById('daysFilter').value || null;
    const letterVal = document.getElementById('letterFilter').value;
    const sortOrderVal = document.getElementById('sortOrder').value;

    const filtered = allVacancies.filter(v => {
      const title = v.name?.toLowerCase() || '';
      const company = v.company?.name?.toLowerCase() || '';
      const desc = v.description?.toLowerCase() || '';

      const keywordMatch = (!includeKeywords || title.includes(includeKeywords) || company.includes(includeKeywords) || desc.includes(includeKeywords)) &&
                           (!excludeKeywords.length || !excludeKeywords.some(w => title.includes(w) || company.includes(w) || desc.includes(w)));

      const areaMatch = !areaFilterVal || (v.area?.name?.toLowerCase() || '').includes(areaFilterVal);

      const hasSalary = v.compensation && !v.compensation.noCompensation;
      const salaryFromMatch = !salaryFromVal || (hasSalary && v.compensation.from >= salaryFromVal);
      const salaryToMatch = !salaryToVal || (hasSalary && v.compensation.to <= salaryToVal);

      const responses = v.totalResponsesCount || 0;
      const responsesFromMatch = !responsesFromVal || responses >= responsesFromVal;
      const responsesToMatch = !responsesToVal || responses <= responsesToVal;

      let workFormat = null;
      if (v.workFormats?.length) {
        for (const fmt of v.workFormats) {
          if (fmt.workFormatsElement?.includes('REMOTE')) workFormat = 'REMOTE';
          if (fmt.workFormatsElement?.includes('ON_SITE')) workFormat = 'ON_SITE';
          if (fmt.workFormatsElement?.includes('HYBRID')) workFormat = 'HYBRID';
        }
      }
      const workFormatMatch = !workFormatVal || workFormat === workFormatVal;

      const daysAgoValue = v.publicationTime?.$ ? (new Date() - new Date(v.publicationTime.$)) / (1000*60*60*24) : Infinity;
      const dateMatch = !daysVal || daysAgoValue <= daysVal;

      const letterMatch = !letterVal ||
                          (letterVal === 'required' && v['@responseLetterRequired'] === true) ||
                          (letterVal === 'not_required' && v['@responseLetterRequired'] === false);

      return keywordMatch && areaMatch && salaryFromMatch && salaryToMatch &&
             responsesFromMatch && responsesToMatch && workFormatMatch && dateMatch && letterMatch;
    });

    if (sortOrderVal === 'responses_desc') filtered.sort((a,b) => (b.totalResponsesCount||0)-(a.totalResponsesCount||0));
    if (sortOrderVal === 'responses_asc') filtered.sort((a,b) => (a.totalResponsesCount||0)-(b.totalResponsesCount||0));

    const vacanciesEl = document.getElementById('hh-vacancies');
    const noResults = document.getElementById('hh-no-results');
    const countEl = document.getElementById('hh-count');
    vacanciesEl.innerHTML = '';

    if (!filtered.length) {
      noResults.style.display = 'block';
    } else {
      noResults.style.display = 'none';
      filtered.forEach(v => {
        const card = document.createElement('div');
        card.className = 'vacancy-card';
        let salaryText = 'не указана';
        if (v.compensation && !v.compensation.noCompensation) {
          const from = v.compensation.from ? `${v.compensation.from} ₽` : '';
          const to = v.compensation.to ? `${v.compensation.to} ₽` : '';
          salaryText = from && to ? `${from} – ${to}` : from || to;
          if (v.compensation.gross) salaryText += ' (до вычета)';
        }

        let workFormatStr = '—';
        if (v.workFormats?.length) {
          for (const fmt of v.workFormats) {
            if (fmt.workFormatsElement?.includes('REMOTE')) workFormatStr = 'Удалённо';
            if (fmt.workFormatsElement?.includes('ON_SITE')) workFormatStr = 'В офисе';
            if (fmt.workFormatsElement?.includes('HYBRID')) workFormatStr = 'Гибрид';
          }
        } else if (v['@workSchedule'] === 'remote') workFormatStr = 'Удалённо';

        const pubDate = v.publicationTime?.$ ? new Intl.DateTimeFormat('ru-RU').format(new Date(v.publicationTime.$)) : 'неизвестно';
        const hasIT = v.company?.badges?.badge?.some(b => b.type === 'employer-it-accreditation');

        card.innerHTML = `
          <h3 class="vacancy-title"><a href="${v.links?.desktop}" target="_blank">${v.name}</a></h3>
          <div class="vacancy-company">${v.company?.name || '—'}</div>
          <div class="vacancy-meta">
            <span class="tag">${v.area?.name || '—'}</span>
            <span class="tag">${salaryText}</span>
            <span class="tag">${workFormatStr}</span>
            <span class="tag secondary">${pubDate}</span>
            <span class="tag">Откликов: ${v.totalResponsesCount || 0}</span>
            <span class="tag secondary">+${v.responsesCount || 0} за сутки</span>
            ${v['@responseLetterRequired'] ? '<span class="tag secondary">📝 Письмо нужно</span>' : ''}
            ${hasIT ? '<span class="tag it">IT</span>' : ''}
          </div>
        `;
        vacanciesEl.appendChild(card);
      });
    }

    countEl.textContent = filtered.length;
  }

// === После загрузки вакансий ===
loadBtn.addEventListener('click', async () => {
  loadBtn.disabled = true;
  loadBtn.textContent = 'Загрузка...';
  allVacancies = await loadAllVacancies(); // загружаем все вакансии
  applyFilters(); // показываем сразу все результаты

  // Добавляем кнопку "Применить фильтры", если её ещё нет
  if (!document.getElementById('applyFiltersBtn')) {
    const btnContainer = document.createElement('div');
    btnContainer.style.cssText = "grid-column: span 2; margin-top: 10px;";
    btnContainer.innerHTML = `
      <button id="applyFiltersBtn" style="
        padding: 8px 16px;
        background: #2c5282;
        color: white;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-size: 14px;
        width: 100%;
      ">Применить фильтры</button>
    `;
    document.querySelector('.filters').appendChild(btnContainer);

    document.getElementById('applyFiltersBtn').addEventListener('click', () => {
      applyFilters(); // применяем фильтры к уже загруженным вакансиям
    });
  }

  loadBtn.disabled = false;
  loadBtn.textContent = 'Загрузить вакансии';
});

  document.getElementById('clearFilters').addEventListener('click', () => {
    document.getElementById('searchQuery').value = 'Системный аналитик';
    document.getElementById('excludeKeywords').value = '';
    document.getElementById('areaFilter').value = '';
    document.getElementById('salaryFrom').value = '';
    document.getElementById('salaryTo').value = '';
    document.getElementById('responsesFrom').value = '';
    document.getElementById('responsesTo').value = '';
    document.getElementById('workFormatFilter').value = '';
    document.getElementById('daysFilter').value = '';
    document.getElementById('letterFilter').value = '';
    document.getElementById('sortOrder').value = '';
    applyFilters();
  });

  modalClose.addEventListener('click', () => modal.remove());
  closeBtn.addEventListener('click', () => modal.remove());
}
