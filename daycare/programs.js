const controls = document.querySelector("#program-controls");
const search = document.querySelector("#program-search");
const topic = document.querySelector("#program-group");
const groupSections = [...document.querySelectorAll(".program-group")];
const status = document.querySelector("#program-results");
const empty = document.querySelector("#no-programs");

function filterPrograms() {
  const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const section of groupSections) {
    let matches = 0;
    const inTopic = !topic.value || section.dataset.group === topic.value;
    for (const entry of section.querySelectorAll(".entry")) {
      const text = entry.textContent.toLowerCase();
      const visible = inTopic && words.every(word => text.includes(word));
      entry.hidden = !visible;
      if (visible) matches++;
    }
    count += matches;
    section.hidden = matches === 0;
  }
  status.textContent = count + (count === 1 ? " program or service" : " programs and services");
  empty.hidden = count > 0;
}

function openLinkedProgram() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) {
    search.value = "";
    topic.value = "";
    filterPrograms();
    target.open = true;
    target.scrollIntoView({ block: "start" });
  }
}

controls.hidden = false;
search.addEventListener("input", filterPrograms);
topic.addEventListener("change", filterPrograms);
window.addEventListener("hashchange", openLinkedProgram);
filterPrograms();
openLinkedProgram();

