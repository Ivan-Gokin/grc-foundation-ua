## Що змінено / What changed

- [ ] Нове джерело / New source
- [ ] Статус чи опис джерела / Source status or description
- [ ] Застосовність / Applicability
- [ ] Положення / Provisions
- [ ] Зіставлення / Mappings
- [ ] Рецензія (`ua/reviews/`) / Review (`ua/reviews/`)
- [ ] Сайт чи документація / Site or docs

## Перевірка / Checklist

- [ ] `python3 engine/scripts/validate.py` дає `0 errors` (без терміналу: вкладка Actions) / gives `0 errors` (without a terminal: the Actions tab)
- [ ] Посилання на офіційний текст додано / Link to the official text included
- [ ] Для змінених джерел оновлено дату звірки з текстом (`last_verified` у `ua/data/sources.csv`) / The date checked against the text (`last_verified` in `ua/data/sources.csv`) updated for changed sources
- [ ] Нові зіставлення мають «Статус» «чернетка» (згенеровані ШІ — «ШІ (не вичитано)») / New mappings have «Статус» «чернетка» (AI-generated: «ШІ (не вичитано)»)
- [ ] Якщо зміна має змінити SoA, оновлено еталон (`node engine/scripts/test_soa.js --update`) / If the change is meant to change the SoA, the golden file is updated (`node engine/scripts/test_soa.js --update`)
- [ ] Немає тексту ISO / No ISO text pasted
