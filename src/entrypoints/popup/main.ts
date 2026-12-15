import { invariant } from "@eoussama/core";
import { mount } from "svelte";

import { initSettings } from "@/lib/state/settings.svelte";

import App from "./App.svelte";
import "./app.css";



const target = document.getElementById("app");

invariant(target, "The popup root element is missing");

// Theme and language go on the page before the first render.
initSettings();
mount(App, { target });
