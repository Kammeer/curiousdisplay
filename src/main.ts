import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { SettingsComponent } from './settings.component';

const isSettings = new URLSearchParams(location.search).get('view') === 'settings';
document.documentElement.classList.toggle('overlay-view', !isSettings);
if (isSettings) document.title = 'CuriousDisplay Settings';
bootstrapApplication(isSettings ? SettingsComponent : AppComponent)
  .catch((error: unknown) => console.error(error));
