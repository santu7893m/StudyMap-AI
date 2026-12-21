import catalog from "./lesson-index.json" with { type: "json" };
type Pair = { url: string; title: string; article?: string };
function video(row: string[]): Pair {
  const [id, title, slug] = row;
  return {
    url: "https://www.youtube.com/watch?v=" + id,
    title,
    article: slug
      ? slug.startsWith("https://")
        ? slug
        : "https://en.wikipedia.org/wiki/" + slug
      : undefined,
  };
}
export function directVideo(raw?: string, title?: string): Pair | undefined {
  if (!raw) return;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return;
    const id =
      u.hostname === "youtu.be"
        ? u.pathname.slice(1)
        : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(
              u.hostname,
            ) && u.pathname === "/watch"
          ? u.searchParams.get("v")
          : null;
    if (id && /^[\w-]{11}$/.test(id))
      return video([id, title || "Topic lesson"]);
  } catch {
    return;
  }
}
// Rows follow the progression of the eight-week study plan. Named concepts
// take precedence over the day number for custom plans and exam syllabi.
const named: [RegExp, number, number][] = [
  [/naive bayes/i, 0, 5],
  [/bayes/i, 0, 3],
  [/nearest neighbou?r|\bknn\b/i, 0, 4],
  [/conditional probability/i, 0, 2],
  [/probability distribution/i, 0, 1],
  [/histogram/i, 1, 0],
  [/box ?plot/i, 1, 2],
  [/normalization/i, 1, 4],
  [/quantile|percentile/i, 1, 3],
  [/one.hot|encoding/i, 1, 5],
  [/correlation/i, 1, 6],
  [/multiple regression/i, 2, 3],
  [/linear regression|least squares/i, 2, 2],
  [/stochastic gradient/i, 2, 6],
  [/gradient descent/i, 2, 5],
  [/pruning/i, 3, 3],
  [/regression tree/i, 3, 2],
  [/feature selection/i, 3, 1],
  [/decision tree|classification tree/i, 3, 0],
  [/entropy/i, 3, 5],
  [/mutual information/i, 3, 6],
  [/cross.validation/i, 4, 0],
  [/bias and variance|overfit/i, 4, 1],
  [/lasso/i, 4, 3],
  [/ridge|regularization/i, 4, 2],
  [/elastic net/i, 4, 5],
  [/dbscan/i, 5, 2],
  [/hierarchical clustering/i, 5, 1],
  [/k.means|clustering/i, 5, 0],
  [/t.sne/i, 5, 4],
  [/umap/i, 5, 5],
  [/cosine similarity/i, 5, 6],
  [/random forest|ensemble/i, 6, 0],
  [/adaboost/i, 6, 2],
  [/gradient boost/i, 6, 3],
  [/xgboost/i, 6, 5],
  [/confusion matrix/i, 7, 0],
  [/sensitivity|specificity/i, 7, 1],
  [/\broc\b|\bauc\b/i, 7, 2],
  [/bootstrap sampling/i, 7, 4],
  [/confidence interval/i, 7, 5],
];
const other: [RegExp, keyof typeof catalog.extras, string?][] = [
  [/logistic regression/i, "131", "Logistic_regression"],
  [/support vector|\bsvm\b/i, "127", "Support_vector_machine"],
  [/\bpca\b|principal component/i, "81", "Principal_component_analysis"],
  [/backprop/i, "142", "Backpropagation"],
  [/neural network|deep learning/i, "aircAruvnKk", "Artificial_neural_network"],
  [/reinforcement learning/i, "138", "Reinforcement_learning"],
  [/covariance/i, "16", "Covariance"],
  [/normal distribution/i, "3", "Normal_distribution"],
  [/friction/i, "fo_pmp5rtzo", "Friction"],
  [/momentum|collisions?/i, "Y-QOfc2XqOk", "Momentum"],
  [
    /rotational motion|rotational dynamics/i,
    "fmXFWi-WfyU",
    "Rotational_motion",
  ],
  [/kinematics|straight line motion/i, "ZM8ECpBuQYE", "Kinematics"],
  [/newton|forces?\b/i, "kKKM8Y-u7ds", "Newton%27s_laws_of_motion"],
  [/\benergy\b|work and power/i, "w4QFJb9a8vo", "Work_(physics)"],
  [/linear algebra|vectors/i, "fNk_zzaMoSs", "Linear_algebra"],
  [/calculus|derivatives?|integrals?/i, "WUvTyaaNkzM", "Calculus"],
  [/\balgebra\b/i, "NybHckSEQBI", "Algebra"],
  [/\bsql\b|postgres/i, "HXV3zeQKqGY"],
  [/javascript/i, "PkZNo7MFNFg"],
  [/html/i, "pQN-pnXPaVg", "HTML"],
  [/\bcss\b/i, "OXGznpKZ_sA", "CSS"],
  [/\bjava\b/i, "eIrMbAQSU34", "Java_(programming_language)"],
  [/c\+\+/i, "vLnPwxZdW4Y", "C%2B%2B"],
  [/\bc programming/i, "KJgsSFOSQv0", "C_(programming_language)"],
  [/data structures/i, "RBSGKlAvoiM", "Data_structure"],
  [/python|robotics/i, "rfscVS0vtbw"],
  [/physics/i, "b1t41Q3xRM8"],
  [/computer science/i, "8mAITcNt710", "Computer_science"],
  [/web dev/i, "pQN-pnXPaVg", "HTML"],
  [/programming/i, "zOjov-2OZ0E", "Computer_programming"],
];
export function lessonVideo(
  course: string,
  title: string,
  week: number,
  day: number,
  cached?: { url?: string; title?: string } | null,
) {
  const saved = directVideo(cached?.url, cached?.title);
  if (saved) return saved;
  const key = course + " " + title;
  const match = named.find(([test]) => test.test(title));
  if (match) return video(catalog.weeks[match[1]][match[2]]);
  if (/python/i.test(key)) {
    const topic = [
      [/functions?/i, "9Os0o3wzS_I"],
      [/list|tuple|dictionary/i, "W8KRzm-HUcc"],
      [/class|objects|oop/i, "ZDa-Z5JzLYM"],
      [/exceptions?/i, "NIWwJbo-9_8"],
      [/file/i, "Uh2ebFW8OYM"],
      [/loop|iteration/i, "6iF8Xb7Z3wQ"],
      [/strings?/i, "k9TUPpGqYTo"],
    ] as const;
    const unit = topic.find(([test]) => test.test(title));
    if (unit) return video(catalog.extras[unit[1]]);
  }
  const specific = other.find(([test]) => test.test(title));
  if (
    /machine learning|\bml\b|data science/i.test(key) &&
    (!specific ||
      (/^(machine learning|data science) · /i.test(title) &&
        /basic vocabulary|guided exercise|independent practice|project and review/i.test(
          title,
        )))
  )
    return video(catalog.weeks[week % 8][day % 7]);
  const rule = specific || other.find(([test]) => test.test(course));
  if (rule) return video([...catalog.extras[rule[1]], rule[2] || ""]);
  return undefined;
}
