// Нажатие на значок расширения открывает боковую панель (а не маленькое окошко):
// панель не закрывается, пока пишется ҚМЖ или презентация.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
