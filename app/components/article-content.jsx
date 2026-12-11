import { getYouTubeVideoId } from "../../src/lib/content-config";

export function isSafeLinkUrl(url) {
  if (typeof url !== "string") return false;
  const value = url.trim();

  if (value.startsWith("#")) return true;
  if (/^\/(?![/\\])/.test(value)) {
    return !/[\\\u0000-\u001f]/.test(value);
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return Boolean(parsed.hostname);
    if (parsed.protocol === "mailto:" || parsed.protocol === "tel:") return Boolean(parsed.pathname);
    return false;
  } catch {
    return false;
  }
}

export function renderInlineMarkdown(text) {
  return text.split(/(!\[[^\]]*\]\(https?:\/\/[^)\s]+\)|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/gi).map((part, index) => {
    const image = part.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/i);
    if (image) {
      return <img alt={image[1]} decoding="async" key={index} loading="lazy" src={image[2]} />;
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link && isSafeLinkUrl(link[2])) {
      return <a href={link[2]} key={index}>{link[1]}</a>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

function ArticleVideo({ url, title, caption }) {
  if (!url) return null;

  const youtubeVideoId = getYouTubeVideoId(url);
  return (
    <figure className="article-video">
      {youtubeVideoId ? (
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src={`https://www.youtube-nocookie.com/embed/${youtubeVideoId}?playsinline=1`}
          title={title}
        />
      ) : (
        <video controls playsInline preload="metadata" src={url}>Votre navigateur ne peut pas lire cette vidéo.</video>
      )}
      {caption?.trim() && <figcaption>{caption.trim()}</figcaption>}
    </figure>
  );
}

export default function ArticleContent({ content, videoUrls = [], videoCaptions = [], articleTitle = "Article" }) {
  const blocks = [];
  const positionedVideos = new Set();
  let paragraph = [];

  function flushParagraph() {
    if (!paragraph.length) return;
    blocks.push({ type: "paragraph", text: paragraph.join(" ") });
    paragraph = [];
  }

  for (const line of String(content ?? "").split(/\r?\n/)) {
    if (!line.trim()) {
      flushParagraph();
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const image = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/i);
    const video = line.trim().match(/^\[\[video_(1|2)\]\]$/);
    if (heading) {
      flushParagraph();
      blocks.push({ type: `h${heading[1].length}`, text: heading[2] });
    } else if (image) {
      flushParagraph();
      blocks.push({ type: "image", alt: image[1], src: image[2] });
    } else if (video) {
      flushParagraph();
      const position = Number(video[1]);
      positionedVideos.add(position);
      blocks.push({ type: "video", position });
    } else if (line.startsWith(">")) {
      flushParagraph();
      blocks.push({ type: "quote", text: line.replace(/^>\s?/, "") });
    } else {
      paragraph.push(line.trim());
    }
  }
  flushParagraph();

  return (
    <>
      <div className="article-body">
        {blocks.map((block, index) => {
          if (block.type === "image") {
            return (
              <figure className="article-image" key={index}>
                <img alt={block.alt} decoding="async" loading="lazy" src={block.src} />
                {block.alt && <figcaption>{block.alt}</figcaption>}
              </figure>
            );
          }
          if (block.type === "video") {
            return (
              <ArticleVideo
                key={index}
                title={`Vidéo ${block.position} : ${articleTitle}`}
                caption={videoCaptions[block.position - 1]}
                url={videoUrls[block.position - 1]}
              />
            );
          }
          if (block.type === "quote") return <blockquote key={index}>{renderInlineMarkdown(block.text)}</blockquote>;
          if (block.type === "h1") return <h2 key={index}>{renderInlineMarkdown(block.text)}</h2>;
          if (block.type === "h2") return <h3 key={index}>{renderInlineMarkdown(block.text)}</h3>;
          if (block.type === "h3") return <h4 key={index}>{renderInlineMarkdown(block.text)}</h4>;
          return <p key={index}>{renderInlineMarkdown(block.text)}</p>;
        })}
      </div>
      {videoUrls.some((url, index) => url && !positionedVideos.has(index + 1)) && (
        <div className="article-videos">
          {videoUrls.map((url, index) => (
            url && !positionedVideos.has(index + 1)
              ? <ArticleVideo
                  key={`fallback-video-${index}`}
                  title={`Vidéo ${index + 1} : ${articleTitle}`}
                  caption={videoCaptions[index]}
                  url={url}
                />
              : null
          ))}
        </div>
      )}
    </>
  );
}
