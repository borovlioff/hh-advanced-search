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
  // Удаляем, если уже открыто
  if (document.getElementById('hh-modal-overlay')) {
    document.getElementById('hh-modal-overlay').remove();
    return;
  }

  // Получаем последний запрос из localStorage
  const lastQuery = localStorage.getItem('hh-advanced-search-query') || 'Системный аналитик';

  // HTML модального окна
  const overlay = document.createElement('div');
  overlay.id = 'hh-modal-overlay';
  overlay.innerHTML = `
    <div id="hh-modal">
      <div id="hh-modal-header">
        <h3>🔍 Расширенный поиск вакансий</h3>
        <button id="hh-modal-close">&times;</button>
      </div>
      <div id="hh-modal-body">
        <p class="subtitle">Найдено: <strong id="hh-count">0</strong></p>

        <!-- Фильтры -->
        <div class="filters">
          <div class="filter-group">
            <label>Поисковый запрос</label>
            <input type="text" placeholder="Системный аналитик, Data Analyst..." id="searchQuery" value="${lastQuery}">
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

        <!-- Список вакансий -->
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

  // Добавляем в DOM
  document.body.appendChild(overlay);

  // === Элементы DOM ===
  const modal = document.getElementById('hh-modal-overlay');
  const loadBtn = document.getElementById('hh-load-btn');
  const closeBtn = document.getElementById('hh-close-btn');
  const modalClose = document.getElementById('hh-modal-close');
  const vacancies = document.getElementById('hh-vacancies');
  const noResults = document.getElementById('hh-no-results');
  const countEl = document.getElementById('hh-count');

  // Фильтры
  const searchQuery = document.getElementById('searchQuery');
  const areaFilter = document.getElementById('areaFilter');
  const salaryFrom = document.getElementById('salaryFrom');
  const salaryTo = document.getElementById('salaryTo');
  const responsesFrom = document.getElementById('responsesFrom');
  const responsesTo = document.getElementById('responsesTo');
  const workFormatFilter = document.getElementById('workFormatFilter');
  const daysFilter = document.getElementById('daysFilter');
  const letterFilter = document.getElementById('letterFilter');
  const sortOrder = document.getElementById('sortOrder');

  // === Состояние ===
  let allVacancies = []; // Все загруженные вакансии

  // === Вспомогательные функции для дат ===
  function parseDate(dateStr) {
    return dateStr ? new Date(dateStr) : null;
  }

  function formatDateTime(dateStr) {
    const date = parseDate(dateStr);
    return date ? new Intl.DateTimeFormat('ru-RU').format(date) : 'неизвестно';
  }

  function daysAgo(dateStr) {
    const date = parseDate(dateStr);
    if (!date) return Infinity;
    const now = new Date();
    const diffTime = now - date;
    return diffTime / (1000 * 60 * 60 * 24); // в днях
  }

  // === Загрузка всех вакансий с пагинацией ===
  async function loadAllVacancies() {
    const limit = 200;
    const baseUrl = 'https://krasnoyarsk.hh.ru/shards/vacancy/search';
   const query = searchQuery.value.trim() || 'Системный аналитик'; 
    const urlParams = new URLSearchParams({
      text: query,
      area: 113,
      limit: limit,
      page: 0
    });

    let allVacancies = [];
    let totalVacancies = null;

    try {
      // Сохраняем запрос
      localStorage.setItem('hh-advanced-search-query', searchQuery.value.trim() || 'Системный аналитик');

      // Первый запрос — чтобы получить общее количество
      const firstResponse = await fetch(`${baseUrl}?${urlParams.toString()}`, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json',
          'Referer': 'https://krasnoyarsk.hh.ru/'
        }
      });

      if (!firstResponse.ok) throw new Error(`Ошибка сети: ${firstResponse.status}`);

      const firstData = await firstResponse.json();

      totalVacancies = firstData.searchCounts?.value || 0;
      console.log(`Найдено вакансий: ${totalVacancies}`);

      const vacanciesFromFirst = firstData.vacancySearchResult?.vacancies || [];
      allVacancies = allVacancies.concat(vacanciesFromFirst);

      const totalPages = Math.ceil(totalVacancies / limit);

      // Загружаем остальные страницы
      for (let page = 1; page < totalPages; page++) {
        urlParams.set('page', page);
        await new Promise(resolve => setTimeout(resolve, 3000)); // 3 секунды задержки

        console.log(`Загрузка страницы ${page + 1} из ${totalPages}...`);

        const response = await fetch(`${baseUrl}?${urlParams.toString()}`, {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/json',
            'Referer': 'https://krasnoyarsk.hh.ru/'
          }
        });

        if (!response.ok) {
          console.warn(`Ошибка на странице ${page}: ${response.status}`);
          continue;
        }

        const data = await response.json();
        const vacancies = data.vacancySearchResult?.vacancies || [];
        allVacancies = allVacancies.concat(vacancies);
      }

      // Удаление дубликатов по vacancyId
      const seenIds = new Set();
      const uniqueVacancies = [];
      for (const vacancy of allVacancies) {
        if (!seenIds.has(vacancy.vacancyId)) {
          seenIds.add(vacancy.vacancyId);
          uniqueVacancies.push(vacancy);
        }
      }

      console.log(`✅ Загружено уникальных вакансий: ${uniqueVacancies.length}`);
      return uniqueVacancies;

    } catch (err) {
      console.error('❌ Ошибка при загрузке:', err);
      alert('Не удалось загрузить вакансии. Проверьте подключение.');
      return allVacancies;
    }
  }

  // === Фильтрация и отображение ===
  function applyFilters() {
    const filtered = allVacancies.filter(vacancy => {
      const areaMatch = !areaFilter.value ||
        vacancy.area.name.toLowerCase().includes(areaFilter.value.toLowerCase());

      const hasCompensation = vacancy.compensation && !vacancy.compensation.noCompensation;
      const salary = hasCompensation ? vacancy.compensation : null;
      const salaryFromVal = salaryFrom.value ? +salaryFrom.value : null;
      const salaryToVal = salaryTo.value ? +salaryTo.value : null;
      const salaryFromMatch = !salaryFromVal || (salary && salary.from && salary.from >= salaryFromVal);
      const salaryToMatch = !salaryToVal || (salary && salary.to && salary.to <= salaryToVal);

      const responses = vacancy.totalResponsesCount || 0;
      const responsesFromVal = responsesFrom.value ? +responsesFrom.value : null;
      const responsesToVal = responsesTo.value ? +responsesTo.value : null;
      const responsesMatch = (!responsesFromVal || responses >= responsesFromVal) &&
                             (!responsesToVal || responses <= responsesToVal);

      let workFormat = null;
      if (vacancy.workFormats?.length) {
        for (const fmt of vacancy.workFormats) {
          if (fmt.workFormatsElement?.includes('REMOTE')) workFormat = 'REMOTE';
          if (fmt.workFormatsElement?.includes('ON_SITE')) workFormat = 'ON_SITE';
          if (fmt.workFormatsElement?.includes('HYBRID')) workFormat = 'HYBRID';
        }
      } else if (vacancy['@workSchedule'] === 'remote') {
        workFormat = 'REMOTE';
      }
      const workFormatMatch = !workFormatFilter.value || workFormat === workFormatFilter.value;

      const daysFilterVal = daysFilter.value;
      let dateMatch = true;
      if (daysFilterVal) {
        const daysAgoValue = daysAgo(vacancy.publicationTime?.$);
        dateMatch = daysAgoValue <= parseInt(daysFilterVal);
      }

      const letterFilterVal = letterFilter.value;
      const letterMatch = !letterFilterVal ||
        (letterFilterVal === 'required' && vacancy['@responseLetterRequired'] === true) ||
        (letterFilterVal === 'not_required' && vacancy['@responseLetterRequired'] === false);

      return areaMatch &&
             salaryFromMatch &&
             salaryToMatch &&
             responsesMatch &&
             workFormatMatch &&
             dateMatch &&
             letterMatch;
    });

    // Сортировка
    let sorted = [...filtered];
    if (sortOrder.value === 'responses_desc') {
      sorted.sort((a, b) => (b.totalResponsesCount || 0) - (a.totalResponsesCount || 0));
    } else if (sortOrder.value === 'responses_asc') {
      sorted.sort((a, b) => (a.totalResponsesCount || 0) - (b.totalResponsesCount || 0));
    }

    // Отображение
    vacancies.innerHTML = '';
    if (sorted.length === 0) {
      noResults.style.display = 'block';
    } else {
      noResults.style.display = 'none';
      sorted.forEach(vacancy => {
        const card = document.createElement('div');
        card.className = 'vacancy-card';

        let salaryText = 'не указана';
        if (vacancy.compensation && !vacancy.compensation.noCompensation) {
          const from = vacancy.compensation.from ? `${vacancy.compensation.from} ₽` : '';
          const to = vacancy.compensation.to ? `${vacancy.compensation.to} ₽` : '';
          salaryText = from && to ? `${from} – ${to}` : from || to;
          if (vacancy.compensation.gross) salaryText += ' (до вычета)';
        }

        let workFormat = '—';
        if (vacancy.workFormats?.length) {
          for (const fmt of vacancy.workFormats) {
            if (fmt.workFormatsElement?.includes('REMOTE')) workFormat = 'Удалённо';
            if (fmt.workFormatsElement?.includes('ON_SITE')) workFormat = 'В офисе';
            if (fmt.workFormatsElement?.includes('HYBRID')) workFormat = 'Гибрид';
          }
        } else if (vacancy['@workSchedule'] === 'remote') {
          workFormat = 'Удалённо';
        }

        const pubDate = formatDateTime(vacancy.publicationTime?.$);
        const hasIT = vacancy.company?.badges?.badge?.some(b => b.type === 'employer-it-accreditation');

        card.innerHTML = `
          <h3 class="vacancy-title"><a href="${vacancy.links?.desktop.trim()}" target="_blank">${vacancy.name}</a></h3>
          <div class="vacancy-company">${vacancy.company.name}</div>
          <div class="vacancy-meta">
            <span class="tag">${vacancy.area.name}</span>
            <span class="tag">${salaryText}</span>
            <span class="tag">${workFormat}</span>
            <span class="tag secondary">${pubDate}</span>
            <span class="tag">Откликов: ${vacancy.totalResponsesCount || 0}</span>
            <span class="tag secondary">+${vacancy.responsesCount || 0} за сутки</span>
            ${vacancy['@responseLetterRequired'] ? '<span class="tag secondary">📝 Письмо нужно</span>' : ''}
            ${hasIT ? '<span class="tag it">IT</span>' : ''}
          </div>
        `;
        vacancies.appendChild(card);
      });
    }

    countEl.textContent = sorted.length;
  }

  // === Загрузка вакансий ===
  loadBtn.addEventListener('click', async () => {
    loadBtn.disabled = true;
    loadBtn.textContent = 'Загрузка...';
    vacancies.innerHTML = '';
    noResults.style.display = 'none';

    allVacancies = await loadAllVacancies();
    applyFilters();

    // Добавляем кнопку "Применить фильтры"
    if (!document.getElementById('applyFiltersBtn')) {
      const btnContainer = document.createElement('div');
      btnContainer.style.cssText = "grid-column: span 2;";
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
    }

    document.getElementById('applyFiltersBtn').onclick = applyFilters;

    loadBtn.disabled = false;
    loadBtn.textContent = 'Загрузить вакансии';
  });

  // === Обработчики событий ===

  // Очистка фильтров
  document.getElementById('clearFilters').addEventListener('click', () => {
    searchQuery.value = 'Системный аналитик';
    areaFilter.value = '';
    salaryFrom.value = '';
    salaryTo.value = '';
    responsesFrom.value = '';
    responsesTo.value = '';
    workFormatFilter.value = '';
    daysFilter.value = '';
    letterFilter.value = '';
    sortOrder.value = '';
    applyFilters();
  });

  // Закрытие окна
  modalClose.addEventListener('click', () => modal.remove());
  closeBtn.addEventListener('click', () => modal.remove());
}