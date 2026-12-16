/* ============================================================
   Service locations reference data.
   This is the single source for every selectable place in the UI.
   Governorate: الدقهلية (Dakahlia) only. Total: 44 locations.
   Load order: config -> i18n -> locations -> api -> dom -> ui -> app -> pages.
   ============================================================ */
(function () {
  'use strict';

  var GOVERNORATE = {id: 'dakahlia', nameAr: 'الدقهلية', nameEn: 'Dakahlia'};

  var GROUPS = [
    {id: 'west-mansoura', nameAr: 'حي غرب المنصورة', nameEn: 'West Mansoura District'},
    {id: 'east-mansoura', nameAr: 'حي شرق المنصورة', nameEn: 'East Mansoura District'},
    {id: 'nearby-centers', nameAr: 'المراكز والمدن الأقرب للمنصورة مباشرة', nameEn: 'Centers and cities nearest Mansoura'},
    {id: 'dakahlia-centers', nameAr: 'باقي مراكز ومدن محافظة الدقهلية', nameEn: 'Other Dakahlia centers and cities'}
  ];

  function place(id, nameAr, nameEn, groupId) {
    return {
      id: id,
      slug: id,
      nameAr: nameAr,
      nameEn: nameEn,
      groupId: groupId,
      governorateId: GOVERNORATE.id,
      governorateAr: GOVERNORATE.nameAr,
      governorateEn: GOVERNORATE.nameEn
    };
  }

  var LOCATIONS = [
    // حي غرب المنصورة — 13
    place('university-district', 'حي الجامعة', 'University District', 'west-mansoura'),
    place('upper-mashaya', 'المشاية العلوية', 'Upper Mashaya', 'west-mansoura'),
    place('lower-mashaya', 'المشاية السفلية', 'Lower Mashaya', 'west-mansoura'),
    place('al-gomhoria-street', 'شارع الجمهورية', 'Al-Gomhoria Street', 'west-mansoura'),
    place('al-galaa', 'الجلاء', 'Al-Galaa', 'west-mansoura'),
    place('ahmed-maher', 'أحمد ماهر', 'Ahmed Maher', 'west-mansoura'),
    place('samia-al-gamal', 'سامية الجمل', 'Samia Al-Gamal', 'west-mansoura'),
    place('sandub', 'سندوب', 'Sandub', 'west-mansoura'),
    place('al-magzar', 'المجزر', 'Al-Magzar', 'west-mansoura'),
    place('masaken-mashaal', 'مساكن مشعل', 'Masaken Mashaal', 'west-mansoura'),
    place('al-abbasi', 'العباسي', 'Al-Abbasi', 'west-mansoura'),
    place('al-tamihi', 'الطميهي', 'Al-Tamihi', 'west-mansoura'),
    place('meet-hadar', 'ميت حدر', 'Meet Hadar', 'west-mansoura'),

    // حي شرق المنصورة — 11
    place('old-toriel', 'توريل القديمة', 'Old Toriel', 'east-mansoura'),
    place('new-toriel', 'توريل الجديدة', 'New Toriel', 'east-mansoura'),
    place('gedila', 'جديلة', 'Gedila', 'east-mansoura'),
    place('qolongil', 'قولونجيل', 'Qolongil', 'east-mansoura'),
    place('suez-canal-street', 'شارع قناة السويس', 'Suez Canal Street', 'east-mansoura'),
    place('al-derasat', 'الدراسات', 'Al-Derasat', 'east-mansoura'),
    place('ezbet-al-shal', 'عزبة الشال', 'Ezbet Al-Shal', 'east-mansoura'),
    place('kafr-al-badamas', 'كفر البدماص', 'Kafr Al-Badamas', 'east-mansoura'),
    place('al-mokhtalat', 'المختلط', 'Al-Mokhtalat', 'east-mansoura'),
    place('courts-complex', 'مجمع المحاكم', 'Courts Complex', 'east-mansoura'),
    place('new-bus-station', 'الأتوبيس الجديد', 'New Bus Station', 'east-mansoura'),

    // المراكز والمدن الأقرب للمنصورة مباشرة — 7
    place('talkha', 'طلخا', 'Talkha', 'nearby-centers'),
    place('mahalla-damana', 'محلة دمنة', 'Mahalla Damana', 'nearby-centers'),
    place('nabaroh', 'نبروه', 'Nabaroh', 'nearby-centers'),
    place('aga', 'أجا', 'Aga', 'nearby-centers'),
    place('sherbin', 'شربين', 'Sherbin', 'nearby-centers'),
    place('dekernes', 'دكرنس', 'Dekernes', 'nearby-centers'),
    place('el-senbellawein', 'السنبلاوين', 'El-Senbellawein', 'nearby-centers'),

    // باقي مراكز ومدن محافظة الدقهلية — 13
    place('meet-ghamr', 'ميت غمر', 'Meet Ghamr', 'dakahlia-centers'),
    place('belqas', 'بلقاس', 'Belqas', 'dakahlia-centers'),
    place('el-stamoni', 'الستاموني', 'El-Stamoni', 'dakahlia-centers'),
    place('gamasa', 'جمصة', 'Gamasa', 'dakahlia-centers'),
    place('new-mansoura', 'المنصورة الجديدة', 'New Mansoura', 'dakahlia-centers'),
    place('monyet-el-nasr', 'منية النصر', 'Monyet El-Nasr', 'dakahlia-centers'),
    place('bani-obeid', 'بني عبيد', 'Bani Obeid', 'dakahlia-centers'),
    place('el-kordi', 'الكردي', 'El-Kordi', 'dakahlia-centers'),
    place('tamy-el-amdid', 'تمي الأمديد', 'Tamy El-Amdid', 'dakahlia-centers'),
    place('meet-salsil', 'ميت سلسيل', 'Meet Salsil', 'dakahlia-centers'),
    place('el-gamaleya', 'الجمالية', 'El-Gamaleya', 'dakahlia-centers'),
    place('el-manzala', 'المنزلة', 'El-Manzala', 'dakahlia-centers'),
    place('el-matareya', 'المطرية', 'El-Matareya', 'dakahlia-centers')
  ];

  function isEnglish() {
    return Boolean(window.I18n && window.I18n.isEnglish());
  }
  function label(location) {
    if (!location) return '';
    return isEnglish() ? location.nameEn : location.nameAr;
  }
  function groupLabel(group) {
    if (!group) return '';
    return isEnglish() ? group.nameEn : group.nameAr;
  }
  function governorateLabel() {
    return isEnglish() ? GOVERNORATE.nameEn : GOVERNORATE.nameAr;
  }
  function find(value) {
    if (value === null || value === undefined) return null;
    var needle = String(value).trim().toLowerCase();
    if (!needle) return null;
    for (var i = 0; i < LOCATIONS.length; i += 1) {
      var location = LOCATIONS[i];
      if (location.id === needle || location.nameAr === String(value).trim() ||
          location.nameEn.toLowerCase() === needle) return location;
    }
    return null;
  }
  function groupById(id) {
    for (var i = 0; i < GROUPS.length; i += 1) {
      if (GROUPS[i].id === id) return GROUPS[i];
    }
    return null;
  }
  function byGroup(groupId) {
    return LOCATIONS.filter(function (location) { return location.groupId === groupId; });
  }
  function nameFor(value) {
    var location = find(value);
    if (location) return label(location);
    return value === null || value === undefined ? '' : String(value);
  }
  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function populateSelect(select, selectedValue) {
    if (!select) return;
    var multiple = select.hasAttribute('multiple');
    var current = selectedValue !== undefined ? selectedValue :
      (multiple ? Array.prototype.map.call(select.selectedOptions || [], function (option) { return option.value; }) : select.value);
    clear(select);

    if (!multiple && select.dataset.includeAll !== 'true') {
      var placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = window.I18n ? window.I18n.t(select.dataset.placeholder || 'اختر المنطقة...') : 'اختر المنطقة...';
      select.appendChild(placeholder);
    }
    if (!multiple && select.dataset.includeAll === 'true') {
      var all = document.createElement('option');
      all.value = '';
      all.textContent = window.I18n ? window.I18n.t(select.dataset.allLabel || 'كل المناطق') : 'كل المناطق';
      select.appendChild(all);
    }

    GROUPS.forEach(function (group) {
      var optgroup = document.createElement('optgroup');
      optgroup.label = groupLabel(group);
      optgroup.dataset.groupId = group.id;
      byGroup(group.id).forEach(function (location) {
        var option = document.createElement('option');
        option.value = location.id;
        option.textContent = label(location);
        option.dataset.search = (location.nameAr + ' ' + location.nameEn + ' ' + group.nameAr + ' ' + group.nameEn).toLowerCase();
        optgroup.appendChild(option);
      });
      select.appendChild(optgroup);
    });

    if (multiple) {
      var selected = Array.isArray(current) ? current : [current];
      Array.prototype.forEach.call(select.options, function (option) {
        option.selected = selected.indexOf(option.value) !== -1;
      });
    } else if (current) {
      select.value = find(current) ? find(current).id : current;
    }
  }

  function filterSelect(select, query) {
    if (!select) return;
    var needle = String(query || '').trim().toLowerCase();
    if (select.hasAttribute('multiple')) {
      var selected = Array.prototype.map.call(select.selectedOptions || [], function (option) { return option.value; });
      if (!needle) { populateSelect(select, selected); return; }
      clear(select);
      var matchedMultiple = 0;
      GROUPS.forEach(function (group) {
        var locations = byGroup(group.id).filter(function (location) {
          return selected.indexOf(location.id) !== -1 ||
            (location.nameAr + ' ' + location.nameEn + ' ' + group.nameAr + ' ' + group.nameEn)
              .toLowerCase().indexOf(needle) !== -1;
        });
        if (!locations.length) return;
        var optgroup = document.createElement('optgroup');
        optgroup.label = groupLabel(group);
        optgroup.dataset.groupId = group.id;
        locations.forEach(function (location) {
          var option = document.createElement('option');
          option.value = location.id;
          option.textContent = label(location);
          option.dataset.search = (location.nameAr + ' ' + location.nameEn).toLowerCase();
          option.selected = selected.indexOf(location.id) !== -1;
          optgroup.appendChild(option);
          matchedMultiple += 1;
        });
        select.appendChild(optgroup);
      });
      if (!matchedMultiple) {
        var emptyMultiple = document.createElement('option');
        emptyMultiple.value = '';
        emptyMultiple.disabled = true;
        emptyMultiple.textContent = window.I18n ? window.I18n.t('لا توجد منطقة مطابقة') : 'لا توجد منطقة مطابقة';
        select.appendChild(emptyMultiple);
      }
      return;
    }
    var current = select.value;
    if (!needle) { populateSelect(select, current); return; }
    clear(select);
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = window.I18n ? window.I18n.t(select.dataset.includeAll === 'true'
      ? (select.dataset.allLabel || 'كل المناطق') : (select.dataset.placeholder || 'اختر المنطقة...'))
      : 'اختر المنطقة...';
    select.appendChild(placeholder);
    var matched = 0;
    GROUPS.forEach(function (group) {
      var locations = byGroup(group.id).filter(function (location) {
        return (location.nameAr + ' ' + location.nameEn + ' ' + group.nameAr + ' ' + group.nameEn)
          .toLowerCase().indexOf(needle) !== -1;
      });
      if (!locations.length) return;
      var optgroup = document.createElement('optgroup');
      optgroup.label = groupLabel(group);
      optgroup.dataset.groupId = group.id;
      locations.forEach(function (location) {
        var option = document.createElement('option');
        option.value = location.id;
        option.textContent = label(location);
        option.dataset.search = (location.nameAr + ' ' + location.nameEn).toLowerCase();
        optgroup.appendChild(option);
        matched += 1;
      });
      select.appendChild(optgroup);
    });
    if (!matched) {
      var empty = document.createElement('option');
      empty.value = '';
      empty.disabled = true;
      empty.textContent = window.I18n ? window.I18n.t('لا توجد منطقة مطابقة') : 'لا توجد منطقة مطابقة';
      select.appendChild(empty);
    }
    if (current && select.querySelector('option[value="' + current + '"]')) select.value = current;
    else select.value = '';
  }

  function renderCoverage(container) {
    if (!container) return;
    clear(container);
    GROUPS.forEach(function (group) {
      var locations = byGroup(group.id);
      var card = document.createElement('article');
      card.className = 'card p-5 sm:p-6';
      var heading = document.createElement('div');
      heading.className = 'flex items-start justify-between gap-4';
      var title = document.createElement('h3');
      title.className = 'font-bold text-lg text-slate-900';
      title.textContent = groupLabel(group);
      var count = document.createElement('span');
      count.className = 'badge shrink-0';
      count.textContent = String(locations.length);
      heading.appendChild(title);
      heading.appendChild(count);
      card.appendChild(heading);
      var list = document.createElement('ul');
      list.className = 'flex flex-wrap gap-2 mt-5';
      locations.forEach(function (location) {
        var item = document.createElement('li');
        var link = document.createElement('a');
        link.className = 'badge !py-2 !px-3 transition-all duration-200 ease-out hover:brightness-95';
        link.href = 'services.html?location=' + encodeURIComponent(location.id);
        link.textContent = label(location);
        item.appendChild(link);
        list.appendChild(item);
      });
      card.appendChild(list);
      container.appendChild(card);
    });
  }

  function init(root) {
    var scope = root || document;
    scope.querySelectorAll('[data-location-select]').forEach(function (select) {
      populateSelect(select);
    });
    scope.querySelectorAll('[data-location-coverage]').forEach(function (container) { renderCoverage(container); });
    scope.querySelectorAll('[data-location-search]').forEach(function (input) {
      if (input.dataset.locationSearchReady === 'true') return;
      input.dataset.locationSearchReady = 'true';
      input.addEventListener('input', function () {
        var target = document.querySelector(input.dataset.locationTarget || '');
        filterSelect(target, input.value);
      });
      if (input.value) filterSelect(document.querySelector(input.dataset.locationTarget || ''), input.value);
    });
  }

  window.Locations = {
    governorate: GOVERNORATE,
    groups: GROUPS,
    all: LOCATIONS,
    find: find,
    groupById: groupById,
    byGroup: byGroup,
    label: label,
    groupLabel: groupLabel,
    governorateLabel: governorateLabel,
    nameFor: nameFor,
    populateSelect: populateSelect,
    filterSelect: filterSelect,
    renderCoverage: renderCoverage,
    init: init
  };

  document.addEventListener('DOMContentLoaded', function () { init(document); });
  document.addEventListener('languagechange', function () { init(document); });
})();
