import { invariant } from "@eoussama/core";
import { mount } from "svelte";

import { initSettings } from "@/lib/state/settings.svelte";

import Options from "./Options.svelte";
import "./options.css";



const target = document.getElementById("app");

invariant(target, "The options root element is missing");

// Theme and language go on the page before the first render.
initSettings();
mount(Options, { target });
