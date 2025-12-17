class NameDrawer {
  #results;
  #args;
  #notPermitted;
  #defaultList;

  static DEFAULTLIST = [
    'Dan',
    'Tyler',
    'Steve',
    'Karen',
    'Jeff',
    'Richard',
    'Susan',
    'Lucia',
    'Isaac',
    'Yuhang'
  ].map((str) => str.toLowerCase());

  static NOT_PERMITTED = {
    steve: ['karen'],
    karen: ['steve'],
    susan: ['isaac', 'lucia'],
    richard: ['jeff'],
    jeff: ['richard'],
    // yuhang: ['tyler'],
    // tyler: ['yuhang'],
  };

  constructor(args, defaultList = NameDrawer.DEFAULTLIST, notPermitted = NameDrawer.NOT_PERMITTED) {
    this.#results = {};
    this.#defaultList = defaultList;
    this.#notPermitted = notPermitted;

    if (args) {
      this.#args = args;
    } else {
      this.#args =
        process.argv.slice(2).length > 0
          ? process.argv.slice(2).map((str) => str.toLowerCase())
          : this.#defaultList;
    }
  }

  assignNames() {
    if (this.#args.length < 2) {
      return console.log('Please provide at least 2 names');
    }

    const maxAttempts = 1000;
    let attempts = 0;
    while (++attempts < maxAttempts) {
      this.#results = {};

      const shuffledList = this.#shuffle([...this.#args]);
      const { length } = shuffledList;
      let valid = true;

      for (let i = 0; i < length; i++) {
        this.#results[shuffledList[i]] = shuffledList[(i + 1) % length];
        const forbiddenSelections = this.#notPermitted[shuffledList[i]];
        if (forbiddenSelections?.includes(this.#results[shuffledList[i]])) {
          valid = false;
          break;
        }
      }

      if (valid) {
        return this;
      }
    }

    console.log('Could not find valid assignment after', maxAttempts, 'attempts');
    console.log('Consider relaxing constraints or adding more participants');
    return this;
  }

  toString() {
    console.log(
      Object.entries(this.#results).reduce(
        (acc, [person1, person2]) => acc + `${person1} draws ${person2}\n`,
        ''
      )
    );
    return this;
  }

  #shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
}

const newNameDrawer = new NameDrawer();
newNameDrawer.assignNames()?.toString();
