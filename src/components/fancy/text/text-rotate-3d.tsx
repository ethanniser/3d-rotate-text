"use client";

import {
  ElementType,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import {
  AnimationOptions,
  useAnimate,
  ValueAnimationTransition,
} from "motion/react";

import { cn } from "@/lib/utils";

// handy function to split text into characters with support for unicode and emojis
const splitIntoCharacters = (text: string): string[] => {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), ({ segment }) => segment);
  }
  // Fallback for browsers that don't support Intl.Segmenter
  return Array.from(text);
};

// helper function to get character at specific index from word objects array
const getCharacterAtIndex = (
  characters: WordObject[],
  targetIndex: number
): string => {
  let currentIndex = 0;
  for (const wordObj of characters) {
    for (const char of wordObj.characters) {
      if (currentIndex === targetIndex) {
        return char;
      }
      currentIndex++;
    }
    // Account for spaces between words
    if (wordObj.needsSpace) {
      if (currentIndex === targetIndex) {
        return " ";
      }
      currentIndex++;
    }
  }
  return " "; // Return space if index is out of bounds
};

// helper function to get total character count including spaces
const getTotalCharacterCount = (characters: WordObject[]): number => {
  return characters.reduce((sum, wordObj) => {
    return sum + wordObj.characters.length + (wordObj.needsSpace ? 1 : 0);
  }, 0);
};

// helper function to create character pairs for animation
const createCharacterPairs = (
  currentChars: WordObject[],
  nextChars: WordObject[]
): Array<{
  currentChar: string;
  nextChar: string;
  isSpace: boolean;
  wordIndex: number;
  charIndex: number;
}> => {
  const pairs: Array<{
    currentChar: string;
    nextChar: string;
    isSpace: boolean;
    wordIndex: number;
    charIndex: number;
  }> = [];

  let currentIndex = 0;

  for (let wordIndex = 0; wordIndex < currentChars.length; wordIndex++) {
    const wordObj = currentChars[wordIndex];

    for (
      let charIndex = 0;
      charIndex < wordObj.characters.length;
      charIndex++
    ) {
      const currentChar = wordObj.characters[charIndex];
      const nextChar = getCharacterAtIndex(nextChars, currentIndex);

      pairs.push({
        currentChar,
        nextChar,
        isSpace: false,
        wordIndex,
        charIndex,
      });

      currentIndex++;
    }

    // Add space if needed
    if (wordObj.needsSpace) {
      const nextChar = getCharacterAtIndex(nextChars, currentIndex);
      pairs.push({
        currentChar: " ",
        nextChar,
        isSpace: true,
        wordIndex,
        charIndex: -1, // Special indicator for space
      });
      currentIndex++;
    }
  }

  return pairs;
};

/**
 * Internal interface for representing words when splitting text by characters.
 */
interface WordObject {
  /**
   * Array of individual characters in the word.
   */
  characters: string[];

  /**
   * Whether this word needs a space after it.
   */
  needsSpace: boolean;
}

interface TextRotate3DProps {
  /**
   * Array of text strings to rotate through.
   * Required prop with no default value.
   */
  texts: string[];

  /**
   * render as HTML Tag
   */
  as?: ElementType;

  /**
   * Time in milliseconds between text rotations.
   * @default 2000
   */
  rotationInterval?: number;

  /**
   * Whether to loop through texts continuously.
   * @default true
   */
  loop?: boolean;

  /**
   * Whether to auto-rotate texts.
   * @default true
   */
  auto?: boolean;

  /**
   * Duration of stagger delay between elements in seconds.
   * @default 0.05
   */
  staggerDuration?: number;

  /**
   * Direction to stagger animations from.
   * @default "first"
   */
  staggerFrom?: "first" | "last" | "center" | number | "random";

  /**
   * Animation transition configuration.
   * @default { type: "spring", damping: 25, stiffness: 300 }
   */
  transition?: ValueAnimationTransition | AnimationOptions;

  /**
   * Direction of rotation
   * @default "right"
   */
  rotateDirection?: "top" | "right" | "bottom" | "left";

  /**
   * Callback function triggered when rotating to next text.
   * @default undefined
   */
  onNext?: (index: number) => void;

  /**
   * Class name for the main container element.
   * @default undefined
   */
  mainClassName?: string;

  /**
   * Class name for the front face element.
   * @default undefined
   */
  frontFaceClassName?: string;

  /**
   * Class name for the secondary face element.
   * @default undefined
   */
  secondFaceClassName?: string;
}

/**
 * Interface for the ref object exposed by TextRotate3D component.
 */
export interface TextRotate3DRef {
  /**
   * Advance to next text in sequence.
   */
  next: () => void;

  /**
   * Go back to previous text in sequence.
   */
  previous: () => void;

  /**
   * Jump to specific text by index.
   */
  jumpTo: (index: number) => void;

  /**
   * Reset back to first text.
   */
  reset: () => void;
}

const TextRotate3D = forwardRef<TextRotate3DRef, TextRotate3DProps>(
  (
    {
      texts,
      as = "p",
      rotationInterval = 2000,
      loop = true,
      auto = true,
      staggerDuration = 0.05,
      staggerFrom = "first",
      transition = { type: "spring", damping: 25, stiffness: 300 },
      rotateDirection = "right",
      onNext,
      mainClassName,
      frontFaceClassName,
      secondFaceClassName,
      ...props
    },
    ref
  ) => {
    const [currentTextIndex, setCurrentTextIndex] = useState(0);
    const [nextTextIndex, setNextTextIndex] = useState(() => {
      // Calculate initial next index
      return texts.length > 1 ? (loop ? 1 : Math.min(1, texts.length - 1)) : 0;
    });
    const [isAnimating, setIsAnimating] = useState(false);
    const [scope, animate] = useAnimate();

    // Determine rotation transform based on direction
    const rotationTransform = useMemo(() => {
      switch (rotateDirection) {
        case "top":
          return "rotateX(90deg)";
        case "right":
          return "rotateY(90deg)";
        case "bottom":
          return "rotateX(-90deg)";
        case "left":
          return "rotateY(-90deg)";
        default:
          return "rotateY(90deg)";
      }
    }, [rotateDirection]);

    // Splitting the current text into animation segments
    const currentCharacters = useMemo(() => {
      const currentText = texts[currentTextIndex];
      const words = currentText.split(" ");
      return words.map((word, i) => ({
        characters: splitIntoCharacters(word),
        needsSpace: i !== words.length - 1,
      }));
    }, [texts, currentTextIndex]);

    // Splitting the next text into animation segments
    const nextCharacters = useMemo(() => {
      const nextText = texts[nextTextIndex];
      const words = nextText.split(" ");
      return words.map((word, i) => ({
        characters: splitIntoCharacters(word),
        needsSpace: i !== words.length - 1,
      }));
    }, [texts, nextTextIndex]);

    // Helper function to calculate stagger delay for each text segment
    const getStaggerDelay = useCallback(
      (index: number, totalChars: number) => {
        const total = totalChars;
        if (staggerFrom === "first") return index * staggerDuration;
        if (staggerFrom === "last")
          return (total - 1 - index) * staggerDuration;
        if (staggerFrom === "center") {
          const center = Math.floor(total / 2);
          return Math.abs(center - index) * staggerDuration;
        }
        if (staggerFrom === "random") {
          const randomIndex = Math.floor(Math.random() * total);
          return Math.abs(randomIndex - index) * staggerDuration;
        }
        return Math.abs(staggerFrom - index) * staggerDuration;
      },
      [staggerFrom, staggerDuration]
    );

    // Function to trigger the 3D animation and text change
    const triggerTextChange = useCallback(
      async (newIndex: number) => {
        if (isAnimating) return;

        setIsAnimating(true);

        // Calculate what the next text after newIndex will be
        const nextAfterNewIndex =
          newIndex === texts.length - 1 ? (loop ? 0 : newIndex) : newIndex + 1;

        // Set the next text index for the back face
        setNextTextIndex(newIndex);

        const totalChars = getTotalCharacterCount(currentCharacters);

        // Create delays array based on staggerFrom
        const delays = Array.from({ length: totalChars }, (_, i) => {
          return getStaggerDelay(i, totalChars);
        });

        // Animate the 3D rotation to reveal the next text
        await animate(
          ".text-rotate-3d-char-box-item",
          { transform: rotationTransform },
          {
            ...transition,
            delay: (i: number) => delays[i] || 0,
          }
        );

        // Update the current text and prepare next text
        setCurrentTextIndex(newIndex);
        setNextTextIndex(nextAfterNewIndex);
        onNext?.(newIndex);

        // Reset all boxes back to normal (the new text is now on the front face)
        await animate(
          ".text-rotate-3d-char-box-item",
          { transform: "rotateX(0deg) rotateY(0deg)" },
          { duration: 0 }
        );

        setIsAnimating(false);
      },
      [
        isAnimating,
        currentCharacters,
        getStaggerDelay,
        rotationTransform,
        animate,
        transition,
        onNext,
        texts.length,
        loop,
      ]
    );

    // Navigation functions
    const next = useCallback(() => {
      if (isAnimating) return;
      const nextIndex =
        currentTextIndex === texts.length - 1
          ? loop
            ? 0
            : currentTextIndex
          : currentTextIndex + 1;

      if (nextIndex !== currentTextIndex) {
        triggerTextChange(nextIndex);
      }
    }, [currentTextIndex, texts.length, loop, triggerTextChange, isAnimating]);

    const previous = useCallback(() => {
      if (isAnimating) return;
      const prevIndex =
        currentTextIndex === 0
          ? loop
            ? texts.length - 1
            : currentTextIndex
          : currentTextIndex - 1;

      if (prevIndex !== currentTextIndex) {
        triggerTextChange(prevIndex);
      }
    }, [currentTextIndex, texts.length, loop, triggerTextChange, isAnimating]);

    const jumpTo = useCallback(
      (index: number) => {
        if (isAnimating) return;
        const validIndex = Math.max(0, Math.min(index, texts.length - 1));
        if (validIndex !== currentTextIndex) {
          triggerTextChange(validIndex);
        }
      },
      [texts.length, currentTextIndex, triggerTextChange, isAnimating]
    );

    const reset = useCallback(() => {
      if (isAnimating) return;
      if (currentTextIndex !== 0) {
        triggerTextChange(0);
      }
    }, [currentTextIndex, triggerTextChange, isAnimating]);

    // Expose navigation functions via ref
    useImperativeHandle(
      ref,
      () => ({
        next,
        previous,
        jumpTo,
        reset,
      }),
      [next, previous, jumpTo, reset]
    );

    // Auto-rotate text
    useEffect(() => {
      if (!auto || isAnimating) return;
      const intervalId = setInterval(next, rotationInterval);
      return () => clearInterval(intervalId);
    }, [next, rotationInterval, auto, isAnimating]);

    // Create character pairs for proper mapping between current and next text
    const characterPairs = useMemo(
      () => createCharacterPairs(currentCharacters, nextCharacters),
      [currentCharacters, nextCharacters]
    );

    const ElementTag = as ?? "p";

    return (
      <ElementTag
        className={cn("flex flex-wrap relative", mainClassName)}
        ref={scope}
        {...props}
      >
        <span className="sr-only">{texts[currentTextIndex]}</span>

        {characterPairs.map((pair, index) => {
          if (pair.isSpace) {
            return (
              <span key={`space-${index}`} className="whitespace-pre">
                {" "}
              </span>
            );
          }

          return (
            <CharBox
              key={`${currentTextIndex}-${index}`}
              currentChar={pair.currentChar}
              nextChar={pair.nextChar}
              frontFaceClassName={frontFaceClassName}
              secondFaceClassName={secondFaceClassName}
              rotateDirection={rotateDirection}
            />
          );
        })}
      </ElementTag>
    );
  }
);

interface CharBoxProps {
  currentChar: string;
  nextChar: string;
  frontFaceClassName?: string;
  secondFaceClassName?: string;
  rotateDirection: "top" | "right" | "bottom" | "left";
}

const CharBox = ({
  currentChar,
  nextChar,
  frontFaceClassName,
  secondFaceClassName,
  rotateDirection,
}: CharBoxProps) => {
  // Get the transform for the second face based on rotation direction
  const getSecondFaceTransform = () => {
    switch (rotateDirection) {
      case "top":
        return `rotateX(-90deg) translateZ(0.5lh)`;
      case "right":
        return `rotateY(90deg) translateX(50%) rotateY(-90deg) translateX(-50%) rotateY(-90deg) translateX(50%)`;
      case "bottom":
        return `rotateX(90deg) translateZ(0.5lh)`;
      case "left":
        return `rotateY(-90deg) translateX(50%) rotateY(90deg) translateX(50%) rotateY(90deg) translateX(50%)`;
      default:
        return `rotateY(90deg) translateZ(1ch)`;
    }
  };

  const secondFaceTransform = getSecondFaceTransform();

  return (
    <span
      className="text-rotate-3d-char-box-item inline-box transform-3d"
      style={{
        transform:
          rotateDirection === "top" || rotateDirection === "bottom"
            ? "translateZ(-0.5lh)"
            : "rotateY(90deg) translateX(50%) rotateY(-90deg)",
      }}
    >
      {/* Front face - shows current character */}
      <div
        className={cn("relative backface-hidden h-[1lh]", frontFaceClassName)}
        style={{
          transform: `${
            rotateDirection === "top" || rotateDirection === "bottom"
              ? "translateZ(0.5lh)"
              : rotateDirection === "left"
              ? "rotateY(90deg) translateX(50%) rotateY(-90deg)"
              : "rotateY(-90deg) translateX(50%) rotateY(90deg)"
          }`,
        }}
      >
        {currentChar}
      </div>

      {/* Second face - shows next character and positioned based on rotation direction */}
      <span
        className={cn(
          "absolute backface-hidden h-[1lh] top-0 left-0",
          secondFaceClassName
        )}
        style={{
          transform: secondFaceTransform,
        }}
      >
        {nextChar}
      </span>
    </span>
  );
};

TextRotate3D.displayName = "TextRotate3D";

export default TextRotate3D;
