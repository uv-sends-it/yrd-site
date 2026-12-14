module.exports = class {
  data() {
    return { permalink: "/assets/assistant.json", eleventyExcludeFromCollections: true };
  }
  render({ assistant }) {
    return JSON.stringify(assistant, null, 2) + "\n";
  }
};
