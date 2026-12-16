import { invariant } from "@eoussama/core";
import { mount } from "svelte";

import { initSettings } from "@/lib/state/settings.svelte";

import Options from "./Options.svelte";
import "./options.css";



const target = document.getElementById("app");

invariant(target, "The options root element is missing");

// The saved settings load before the first render, so the page opens with them.
void initSettings().then(() => mount(Options, { target }));
