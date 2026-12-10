import { mount } from 'svelte';
import './app.css';
import App from './app/App.svelte';
import { app } from './app/state.svelte.ts';
import { update } from './app/update.svelte.ts';

mount(App, { target: document.getElementById('app')! });
void app.start();
update.start();
