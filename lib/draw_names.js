export default class NameDrawer {
  static MAX_ATTEMPTS = 1000;

  #names;
  #notPermitted;

  constructor(names, notPermitted = {}) {
    this.#names = names.map((name) => name.toLowerCase());
    this.#notPermitted = notPermitted;
  }

  assignNames() {
    if (this.#names.length < 2) {
      throw new Error('Please provide at least 2 names');
    }

    for (let attempt = 0; attempt < NameDrawer.MAX_ATTEMPTS; attempt++) {
      const assignments = this.#drawOnce();
      if (assignments) {
        return assignments;
      }
    }

    throw new Error(
      `Could not find a valid assignment after ${NameDrawer.MAX_ATTEMPTS} attempts. Consider relaxing constraints or adding more participants.`
    );
  }

  #drawOnce() {
    const shuffled = this.#shuffle([...this.#names]);
    const assignments = {};

    for (let i = 0; i < shuffled.length; i++) {
      const giver = shuffled[i];
      const receiver = shuffled[(i + 1) % shuffled.length];
      if (this.#notPermitted[giver]?.includes(receiver)) {
        return null;
      }
      assignments[giver] = receiver;
    }

    return assignments;
  }

  #shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
}
