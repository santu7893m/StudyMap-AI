const film =
  /\b(?:film[\s-]*making|film production|cinematography|video production|making (?:a )?film|film studies|film direction)\b/i;
const filmBook =
  "https://openlibrary-repo.ecampusontario.ca/xmlui/bitstream/handle/123456789/429/Exploring-Movie-Construction-and-Production-1499438054.pdf";
export function courseBook(course: string) {
  if (film.test(course))
    return {
      title: "Exploring Movie Construction and Production",
      url: filmBook,
    };
  if (/machine learning|\bml\b/i.test(course))
    return {
      title: "Mathematics for Machine Learning",
      url: "https://mml-book.github.io/book/mml-book.pdf",
    };
  if (/deep learning|neural networks/i.test(course))
    return {
      title: "Dive into Deep Learning",
      url: "https://d2l.ai/pdf/Dive-into-Deep-Learning-pytorch.pdf",
    };
  if (/\bpython\b/i.test(course))
    return {
      title: "Python for Everybody",
      url: "https://www.py4e.com/book.php",
    };
}
const lessons: [RegExp, string, string, string][] = [
  [
    /shot list/i,
    "BdyhNmVFXdw",
    "Planning a shot list",
    "https://www.studiobinder.com/blog/what-is-a-shot-list-example/",
  ],
  [/storyboard/i, "CW27YFqE9hc", "Storyboarding for beginners", "Storyboard"],
  [
    /composi(?:tion|ng)|rule of thirds/i,
    "qQNiqzuXjoM",
    "Camera framing and shot composition",
    "https://www.studiobinder.com/blog/rules-of-shot-composition-in-film/",
  ],
  [
    /framing|frame a shot/i,
    "hUmZldt0DTg",
    "Film composition and framing",
    "https://www.studiobinder.com/blog/types-of-camera-shot-frames-in-film/",
  ],
  [
    /camera angles?|shot angles?/i,
    "wLfZL9PZI9k",
    "Camera angles explained",
    "Camera_angle",
  ],
  [
    /shot size|types of shots|camera shots|close.up|wide shot/i,
    "AyML8xuKfoc",
    "Camera shots and shot sizes",
    "Shot_(filmmaking)",
  ],
  [
    /camera movement|moving the camera/i,
    "tHry2kpvdaw",
    "Camera movement and performance",
    "Tracking_shot",
  ],
  [
    /lighting|three.point light/i,
    "j_Sov3xmgwg",
    "Three-point lighting tutorial",
    "Three-point_lighting",
  ],
  [
    /screenplay|screenwriting|script ?writ/i,
    "KUnclLt2RqQ",
    "Screenplay formatting techniques",
    "Screenplay",
  ],
  [
    /directing actors|actor direction|directing performance/i,
    "SJyTb90neKs",
    "Directing actors",
    "Film_director",
  ],
  [
    /sound design|sound editing|audio post|sound mixing/i,
    "Gc4z7spf7VU",
    "Post-production sound for film",
    "Sound_design",
  ],
  [
    /editing|cuts\b|transitions/i,
    "OAH0MoAv2CI",
    "Editing with cuts and transitions",
    "Film_transition",
  ],
  [
    /equipment|camera gear/i,
    "skzlVAFXTik",
    "Essential film equipment for beginners",
    "Cinematography",
  ],
  [
    /film foundations|filmmaking basics|introduction to film|film production stages|filmmaking process/i,
    "t33owpmMTfo",
    "Introduction to filmmaking for beginners",
    "Filmmaking",
  ],
];
export function filmLesson(course: string, topic: string) {
  if (
    (film.test(course) ||
      /storytelling|writing|fiction|screenplay|character development|animation/i.test(
        course + " " + topic,
      )) &&
    !/personality|personal growth|ethics|moral development|leadership/i.test(
      course + " " + topic,
    )
  ) {
    if (/character arcs?|character development exercises/i.test(topic))
      return {
        title: "7 Character Development Exercises",
        url: "https://www.youtube.com/watch?v=WvK1ed0dhj8",
        article: "https://www.studiobinder.com/blog/character-arc/",
      };
    if (
      /character (development|design|creation)|(?:building|creating|writing|developing) (?:\w+ ){0,2}characters?|characterization/i.test(
        topic,
      )
    )
      return {
        title: "Character Development · How to Create Great Characters",
        url: "https://www.youtube.com/watch?v=YLGDbLBMxlU",
        article: "https://www.studiobinder.com/blog/character-development/",
      };
  }
  if (!film.test(course)) return;
  const hit = lessons.find(([pattern]) => pattern.test(topic));
  if (!hit) return;
  const [, id, title, article] = hit;
  return {
    title,
    url: "https://www.youtube.com/watch?v=" + id,
    article: article.startsWith("https:")
      ? article
      : "https://en.wikipedia.org/wiki/" + article,
  };
}
