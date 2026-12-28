export type Lesson = {
  title: string;
  lookup?:string;
  chapters?: string[];
  cachedResources?: {
    reviewOf?:string;
    docs?: { url?: string; title?:string } | null;
    youtube?: { url: string; title: string } | null;
  } | null;
};
export type Reading = {
  title: string;
  body: string;
  exercise: string;
  site: string;
  book: string;
  pdf: string;
  doc?: string;
};
const sk = "https://scikit-learn.org/stable/modules/";
const ml = [
  [
    "Features and labels",
    "https://developers.google.com/machine-learning/intro-to-ml",
    "A feature is information available when making a prediction. A label is the outcome you want to predict. For a delivery-time model, distance and departure time are features. Actual arrival time belongs in the label. Using it as an input would leak the answer.",
    "List three inputs you could know at dispatch time. Cross out any that depend on what happens later.",
  ],
  [
    "Preparing data",
    sk + "preprocessing.html",
    "A transformation learned from the full dataset can reveal information about the test set. Split the rows first. Fit the scaler on training rows and reuse those parameters for new observations. If training distances have mean 10 and standard deviation 2, a distance of 14 scales to 2.",
    "Standardise distances of 8 and 12. Explain why a new customer should not change the training mean.",
  ],
  [
    "Linear regression",
    sk + "linear_model.html",
    "A linear model predicts a numeric outcome by adding a weighted contribution from each feature to an intercept. With a fixed delay of 5 minutes and 3 minutes per kilometre, a 4 km delivery takes an estimated 17 minutes. A 20-minute observation leaves a residual of 3 minutes.",
    "Predict the time for 7 km. Compare with an actual time of 23 minutes and calculate the signed residual.",
  ],
  [
    "Classification and decision trees",
    sk + "tree.html",
    "A decision tree asks a sequence of feature questions. A rule such as distance above 5 km splits deliveries into two groups. Each leaf can predict the most frequent class among training examples in that group. Very deep trees can memorise individual orders.",
    "Draw a two-level tree using distance and traffic. Trace one short rush-hour trip through it.",
  ],
  [
    "Validation and overfitting",
    sk + "cross_validation.html",
    "In five-fold validation, split training data into five groups. Train on four groups and evaluate on the fifth, rotating until each has been held out. Choose settings using these scores and reserve a separate final test set. For forecasting, keep later observations out of earlier training windows.",
    "Average validation errors of 4, 5, 3, 6 and 7 minutes. Explain what a much lower training error could mean.",
  ],
  [
    "Clustering",
    sk + "clustering.html",
    "Clustering groups similar examples without target labels. K-means alternates between assigning examples to the nearest centre and moving each centre to the mean of its assigned points. Units matter because large numeric ranges can dominate distance.",
    "With centres at 2 and 9, assign 1, 3, 8 and 12 to their closest centre. Recalculate both means.",
  ],
  [
    "Ensembles",
    sk + "ensemble.html",
    "A random forest combines decision trees trained on different samples with random subsets of features considered at splits. Averaging helps when the trees make different mistakes. If three trees predict 12, 15 and 18 minutes, their mean prediction is 15.",
    "Compare that mean with a 16-minute trip. Explain why averaging cannot remove a bias shared by all three trees.",
  ],
  [
    "Evaluating a project",
    sk + "model_evaluation.html",
    "Start with a simple baseline. Compare both models on the same unseen data. Mean absolute error gives the typical size of a miss in the original units. Absolute errors of 2, 3 and 7 minutes average to 4 minutes. Check separate groups as well as the overall score.",
    "Compare a baseline error of 6 minutes to a model error of 4. Write a report covering the improvement, one failure case and a deployment limit.",
  ],
  [
    "Neural networks",
    "https://d2l.ai/chapter_introduction/index.html",
    "A neural network composes learned transformations. A unit combines inputs with weights and a bias, then applies an activation. With ReLU, negative values become zero. A weighted sum of -2 produces 0, while 3 passes through unchanged.",
    "Evaluate ReLU(2x - 1) for x equal to 0, 1 and 3. Identify where the output changes slope.",
  ],
  [
    "Principal component analysis",
    sk + "decomposition.html",
    "PCA projects centred observations onto orthogonal directions ordered by variance. A two-dimensional cloud stretched along a diagonal can often be approximated by one coordinate along that diagonal. Low variance does not automatically mean a feature is irrelevant to prediction.",
    "Sketch points near y = x and mark the direction that preserves most of their spread.",
  ],
  [
    "Support vector machines",
    sk + "svm.html",
    "A linear support vector classifier balances a wide separating margin against classification errors. Nearby training points called support vectors help define the boundary. Scaling changes the geometry of the problem.",
    "Sketch two groups of points and draw the widest separating strip you can. Mark the points that constrain the strip.",
  ],
];
const rules = [
  /features? and labels?|intro to ml/i,
  /preprocess|cleaning|scaling|standardiz/i,
  /linear regression|least squares/i,
  /decision tree|classification/i,
  /cross.validation|overfit|train.test/i,
  /clustering|k.means/i,
  /ensemble|random forest|boosting/i,
  /metrics|evaluation|precision|recall score/i,
  /neural|deep learning|backprop/i,
  /\bpca\b|principal component/i,
  /\bsvm\b|support vector/i,
];
const practice = [
  "Write a measurable success criterion for this task.",
  "Annotate each step with its input and output.",
  "Cover the explanation and repeat the calculation or reasoning.",
  "Change one input and predict the effect before checking.",
  "Implement a small example and record the result.",
  "Check an edge case and explain any unexpected result.",
  "Summarise the method, its assumptions and one limitation.",
];
const python = "https://docs.python.org/3/tutorial/";
const catalog: [RegExp, string, string, string, string][] = [
  [
    /python|robotics/i,
    "Think Python, second edition",
    "https://greenteapress.com/thinkpython2/thinkpython2.pdf",
    python,
    "A function turns inputs into a reusable result. For example, def stop(cm): return cm < 20 gives True for 12 and False for 20. A test at the exact threshold distinguishes < from <=.",
  ],
  [
    /javascript|web dev/i,
    "Eloquent JavaScript",
    "https://eloquentjavascript.net/Eloquent_JavaScript.pdf",
    "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    "An array transformation can leave its input intact. For example, [2,3].map(x => x * x) produces [4,9]. Check how the same expression behaves on an empty array.",
  ],
  [
    /\bsql\b|postgres/i,
    "PostgreSQL 17 manual",
    "https://www.postgresql.org/files/documentation/pdf/17/postgresql-17-A4.pdf",
    "https://www.postgresql.org/docs/17/tutorial.html",
    "A query describes the rows you want. SELECT city, COUNT(*) FROM orders GROUP BY city returns one count per city. Filter individual rows with WHERE before grouping.",
  ],
  [
    /calculus|derivative|integral/i,
    "OpenStax Calculus Volume 1",
    "https://assets.openstax.org/oscms-prodcms/media/documents/Calculus_Volume_1_-_WEB.pdf",
    "https://openstax.org/books/calculus-volume-1/pages/1-introduction",
    "A derivative describes local change. For f(x) = x squared, the slope at x = 3 is 6. Integrating the slope 2x from 0 to 3 recovers the total change of 9.",
  ],
  [
    /linear algebra|probability|statistics|matrices/i,
    "Mathematics for Machine Learning",
    "https://mml-book.github.io/book/mml-book.pdf",
    "https://mml-book.github.io/",
    "A weighted sum can be written as a dot product. Multiplying [2,3] by weights [4,1] and adding gives 11. Change the first weight by one and observe the effect on the result.",
  ],
  [
    /physics|kinematics|force|momentum|mechanics/i,
    "",
    "",
    "https://openstax.org/books/university-physics-volume-1/pages/1-introduction",
    "For motion with constant acceleration, the change in velocity equals acceleration times elapsed time. A cart starting from rest at 2 metres per second squared reaches 6 metres per second after three seconds.",
  ],
];
export function reading(
  course: string,
  lesson: Lesson,
  week = 0,
  day = 0,
): Reading {
  const title = lesson.title;
  const key = course + " " + title;
  const mlIndex = rules.findIndex((re) => re.test(title));
  const isML =
    /machine learning|\bml\b|data science|deep learning|neural network/i.test(
      key,
    );
  let body = "",
    site = "",
    book = "",
    pdf = "",
    name = title,
    doc = "";
  let task = practice[day % 7];
  if (
    isML ||
    (mlIndex >= 0 && !course.trim())
  ) {
    const idx =
      mlIndex >= 0
        ? mlIndex
        : /deep learning|neural network/i.test(course)
          ? 8
          : week % 8;
    const [subject, url, concept, example] = ml[idx];
    name = subject + " · " + (title.split(" · ").pop() || title);
    site = url;
    body = concept;
    task = example + " " + task;
    book =
      idx === 8
        ? "Dive into Deep Learning"
        : "Mathematics for Machine Learning";
    pdf =
      idx === 8
        ? "https://d2l.ai/pdf/Dive-into-Deep-Learning-pytorch.pdf"
        : "https://mml-book.github.io/book/mml-book.pdf";
    doc =
      idx === 3
        ? "https://cs229.stanford.edu/notes_archive/cs229-notes-dt.pdf"
        : "https://cs229.stanford.edu/lectures-spring2022/main_notes.pdf";
    if (idx !== 8) {
      const pages = [257, 257, 295, 257, 257, 354, 257, 257, 17, 323, 376];
      pdf += "#page=" + pages[idx];
      book += " · p. " + pages[idx];
    }
    if (idx !== 3)
      doc += "#page=" + [6, 6, 9, 21, 126, 136, 104, 104, 82, 156, 61][idx];
  } else {
    const match =
      catalog.find(([re]) => re.test(course)) ??
      catalog.find(([re]) => re.test(title));
    if (match) {
      [, book, pdf, site, body] = match;
      if (site === python)
        site += /list|dic[t]|structure/i.test(title)
          ? "datastructures.html"
          : /function|loop|control/i.test(title)
            ? "controlflow.html"
            : "";
      if (/force/i.test(title) && /physics/i.test(course))
        site =
          "https://openstax.org/books/university-physics-volume-1/pages/5-1-forces";
    }
  }

  const physics = [
    [/electric charge|electric field/i, 3],
    [/gauss.s law/i, 53],
    [/electric potential/i, 102],
    [/capacit/i, 157],
    [/electric current|resistance/i, 195],
    [/circuits/i, 240],
    [/magnetic force|magnetic field/i, 300],
    [/induction/i, 385],
    [/electromagnetic waves/i, 431],
    [/light|optics/i, 474],
    [/interference/i, 580],
    [/diffraction/i, 607],
  ] as const;
  const electromag = physics.find(([re]) => re.test(key));
  if (electromag && !isML && /physics|electric|magnet|optics/i.test(key)) {
    book = "OpenStax University Physics · p. " + electromag[1];
    pdf =
      "https://org.coloradomesa.edu/~bhosterman/phys132_textbook.pdf#page=" +
      electromag[1];
    site = "";
    body = "";
  }
  const cached = lesson.cachedResources?.docs?.url;
  if (
    cached &&
    /^https:\/\//i.test(cached) &&
    !/(youtube\.com|youtu\.be|[?&]q=|\/search[?/])/i.test(cached)
  ) {
    if (/\.pdf([?#]|$)/i.test(cached)) doc = cached;
    else site = cached;
  }
  return { title: name, site, book, pdf, doc, body, exercise: task };
}
