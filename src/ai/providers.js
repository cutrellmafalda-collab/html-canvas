/**
 * @typedef {Object} AIProvider
 * @property {string} name
 * @property {(prompt: string) => {prompt: string, context: Object, provider: string}} planPrompt
 * @property {(canvas: Object, instruction: string) => {instruction: string, options: Object, provider: string}} planEdit
 * @property {(selection: Object, instruction: string) => {instruction: string, options: Object, provider: string}} planRefine
 * @property {(canvas: Object) => {prompt: string, context: Object, provider: string}} planRegenerate
 */

export class MockProvider {
  constructor(options = {}) {
    this.name = options.name ?? "mock";
  }

  planPrompt(prompt) {
    return {
      prompt: String(prompt ?? ""),
      context: {},
      provider: this.name,
    };
  }

  planEdit(_canvas, instruction) {
    return {
      instruction: String(instruction ?? ""),
      options: {},
      provider: this.name,
    };
  }

  planRefine(selection = {}, instruction) {
    return {
      instruction: String(instruction ?? ""),
      options: {
        selection,
      },
      provider: this.name,
    };
  }

  planRegenerate(canvas = {}) {
    return {
      prompt: String(canvas.prompt ?? "Regenerate canvas"),
      context: {},
      provider: this.name,
    };
  }
}

export class OpenAIProvider {
  constructor(options = {}) {
    this.name = options.name ?? "openai";
  }

  planPrompt() {
    throw new Error("OpenAIProvider is a future provider slot and is not implemented.");
  }

  planEdit() {
    throw new Error("OpenAIProvider is a future provider slot and is not implemented.");
  }

  planRefine() {
    throw new Error("OpenAIProvider is a future provider slot and is not implemented.");
  }

  planRegenerate() {
    throw new Error("OpenAIProvider is a future provider slot and is not implemented.");
  }
}

export function createMockProvider(options = {}) {
  return new MockProvider(options);
}
