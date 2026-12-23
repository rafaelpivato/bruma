function configurePanel() {
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    .catch(error => console.warn('Bruma: could not configure side panel', error));
}
chrome.runtime.onInstalled.addListener(configurePanel);
chrome.runtime.onStartup.addListener(configurePanel);
configurePanel();
