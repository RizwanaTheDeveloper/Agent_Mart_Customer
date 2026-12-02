import { Platform } from 'react-native';

// Web only: hover, press and keyboard-focus feedback for every button-like element, plus the pastel page background.
// Phones have no hover, so the native apps keep the normal press feedback.
const css = `
[role=button],[role=link],[role=menuitem],[role=tab]{transition:box-shadow .15s ease,filter .15s ease,background-color .15s ease,transform .1s ease;cursor:pointer}
[role=button]:hover,[role=link]:hover,[role=tab]:hover{filter:brightness(1.1);box-shadow:0 4px 14px rgba(11,31,92,.2)}
[role=menuitem]:hover{background-color:#E1EAF8}
[role=button]:active,[role=link]:active{transform:scale(.98)}
[aria-disabled=true]:hover,[aria-disabled=true]:active{filter:none;box-shadow:none;transform:none;cursor:not-allowed}
html,body{background:#EEF3FB}
`;

export function installWebStyles() {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('agentmart-web-styles')) return;
  const viewport = document.querySelector('meta[name=viewport]');
  const lock = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
  if (viewport) viewport.setAttribute('content', lock); else { const meta = document.createElement('meta'); meta.name = 'viewport'; meta.content = lock; document.head.appendChild(meta); }
  const style = document.createElement('style');
  style.id = 'agentmart-web-styles';
  style.textContent = css;
  document.head.appendChild(style);
}
