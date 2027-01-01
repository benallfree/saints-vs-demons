// Starts the game, or the character browser if the address asks for it, such as /?characters=joan.
import(new URLSearchParams(location.search).has('characters') ? './characters/browser.js' : './main.js');
