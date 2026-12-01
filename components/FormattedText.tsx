import { Fragment } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, radii } from "../constants/theme";

interface InlineSegment {
  text: string;
  bold: boolean;
}

function stripSingleAsterisks(input: string): string {
  return input.replace(/\*/g, "");
}

function parseInlineBold(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let pos = 0;

  while (pos < text.length) {
    const openIdx = text.indexOf("**", pos);
    if (openIdx === -1) {
      const rest = stripSingleAsterisks(text.slice(pos));
      if (rest) segments.push({ text: rest, bold: false });
      break;
    }

    if (openIdx > pos) {
      const before = stripSingleAsterisks(text.slice(pos, openIdx));
      if (before) segments.push({ text: before, bold: false });
    }

    const closeIdx = text.indexOf("**", openIdx + 2);
    if (closeIdx === -1) {
      const trailing = stripSingleAsterisks(text.slice(openIdx + 2));
      if (trailing) segments.push({ text: trailing, bold: false });
      break;
    }

    const boldText = stripSingleAsterisks(text.slice(openIdx + 2, closeIdx));
    if (boldText) {
      segments.push({ text: boldText, bold: true });
    }
    pos = closeIdx + 2;
  }

  return segments;
}

function InlineText({ text }: { text: string }) {
  const segments = parseInlineBold(text);
  return (
    <Text style={styles.bodyText}>
      {segments.map((seg, idx) =>
        seg.bold ? (
          <Text key={idx} style={styles.boldText}>
            {seg.text}
          </Text>
        ) : (
          <Fragment key={idx}>{seg.text}</Fragment>
        ),
      )}
    </Text>
  );
}

type BlockLine =
  | { kind: "bullet"; content: string }
  | { kind: "numbered"; label: string; content: string }
  | { kind: "text"; content: string };

function parseLine(line: string): BlockLine {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("- ")) {
    return { kind: "bullet", content: trimmed.slice(2) };
  }
  const numMatch = /^(\d+)\.\s+(.*)$/.exec(trimmed);
  if (numMatch) {
    return { kind: "numbered", label: `${numMatch[1]}.`, content: numMatch[2] };
  }
  return { kind: "text", content: line };
}

export function FormattedText({ text }: { text: string }) {
  if (!text) return null;

  const paragraphs = text.split(/\r?\n\s*\r?\n/);

  return (
    <View style={styles.container}>
      {paragraphs.map((block, pIdx) => {
        const lines = block.split(/\r?\n/).filter((l) => l.length > 0);
        if (lines.length === 0) return null;

        const parsedLines = lines.map(parseLine);
        const hasList = parsedLines.some(
          (l) => l.kind === "bullet" || l.kind === "numbered",
        );

        if (!hasList) {
          return (
            <InlineText key={pIdx} text={lines.join(" ")} />
          );
        }

        return (
          <View key={pIdx} style={styles.listBlock}>
            {parsedLines.map((item, lIdx) => {
              if (item.kind === "bullet") {
                return (
                  <View key={lIdx} style={styles.listRow}>
                    <View style={styles.bulletDot} />
                    <View style={styles.listContent}>
                      <InlineText text={item.content} />
                    </View>
                  </View>
                );
              }
              if (item.kind === "numbered") {
                return (
                  <View key={lIdx} style={styles.listRow}>
                    <Text style={styles.numberLabel}>{item.label}</Text>
                    <View style={styles.listContent}>
                      <InlineText text={item.content} />
                    </View>
                  </View>
                );
              }
              return <InlineText key={lIdx} text={item.content} />;
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  listBlock: {
    gap: 6,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryGlow,
    marginTop: 10,
  },
  numberLabel: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 24,
    color: colors.primaryGlow,
    minWidth: 18,
  },
  listContent: {
    flex: 1,
  },
  bodyText: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: "rgba(244, 242, 255, 0.92)",
  },
  boldText: {
    fontFamily: fonts.bold,
    color: colors.text,
  },
});
