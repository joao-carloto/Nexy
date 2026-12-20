import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import sqlite3 from 'sqlite3';
import { encode } from 'html-entities';

import {
  generateImage,
  editImage,
  resizeImage,
  cropAndResizeToThumbnail,
  assertValidImageFile,
} from './image_creator.js';
import { AI_COMPOSITE } from './ai_provenance.mjs';
import { configureConnection } from './db_setup.mjs';
import { getRandomElement, getRandomBoolean, getRandomUserIdFromDB } from './utils.js';
import { languageForUiLocale, resolveGenerationLanguage } from './languages.mjs';
import {
  createPostText,
  createCommentText,
  cleanUpPost,
  mockImage,
  editText,
  createPsyopPostText,
  createPsyopCommentText,
  createPsyopDemolisherReply,
  looksLikePortuguese,
} from './text_creator.js';
import {
  DB_PATH,
  POST_IMAGES_DIR as postImagesDir,
  POST_THUMBNAILS_DIR as postThumbnailsDir,
  TEMP_UPLOADS_DIR as tempUploadsDir,
} from './paths.mjs';

// Orchestrates post generation pipelines used by server/app.mjs routes:
// - /create_bot_post -> createAIPost
// - /create_human_post -> createHumanPost
// - /create_psyop_post -> createPsyopPost

const db = new sqlite3.Database(DB_PATH);
// busy_timeout + WAL, with SQLITE_BUSY handled: see server/db_setup.mjs.
configureConnection(db, 'post_creator');

// Generate a random alphanumeric GUID with specified length
function generateGUID(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

// Load environment variables from .env file
dotenv.config();

// AI client is handled in text_creator.js and image_creator.js

const serious_topics = [
  'Economy',
  'Sports',
  'Politics',
  'World News',
  'Business',
  'Technology',
  'Health',
  'Entertainment',
  'Lifestyle',
  'Opinion',
  'Science',
  'Immigration',
  'Education',
  'Weather',
];

const lightTopics = ['some music celebrity', 'some TV celebrity', 'some movie celebrity', 'some sports celebrity'];

function removeHashtags(text) {
  return text.replace(/#[\w-]+/g, '').trim();
}

function removeEmojis(text) {
  return text.replace(/[\u{1F600}-\u{1F64F}]/gu, '').trim();
}

async function createAIPost({
  userId = undefined,
  topic = undefined,
  isFakeNews = undefined,
  numComments = undefined,
  locale = 'en',
}) {
  // If caller does not force a user, pick one bot account from DB.
  if (userId === undefined) {
    userId = await getRandomUserIdFromDB();
  }

  if (topic === undefined || topic === '') {
    // Balance betwen 50% light and 50% serious topics.
    let random_index = Math.floor(Math.random() * 2);
    let topic_list = random_index === 0 ? serious_topics : lightTopics;
    topic = getRandomElement(topic_list);
  }

  if (isFakeNews === undefined) {
    isFakeNews = getRandomBoolean();
  }

  // The creator's UI language, if the teacher made it visible; otherwise the
  // class's main language (see resolveGenerationLanguage).
  const language = resolveGenerationLanguage(languageForUiLocale(locale));

  console.log(`Topic: ${topic}`);

  // Text generation and image generation are intentionally decoupled:
  // text comes first, then image prompt is derived from sanitized text.
  const postText = await createPostText(topic, isFakeNews, language);

  console.log('\nCaption:');
  console.log(postText);

  // Pre-generate postId so DB id and image filename stay aligned (<id>.png).
  const provisionalPostId = generateGUID(11);
  await generateImage(
    `Create a square photo inspired by this social media post: "${removeEmojis(removeHashtags(postText))}".
    Match the photo's quality and style to who would plausibly have posted it:
    - A regular person sharing a personal moment, opinion or rumour: a casual smartphone snapshot,
      slightly imperfect framing, natural lighting, no professional editing or filters.
    - A brand, shop or small business promoting something: a decent, well-lit product or venue photo,
      reasonably composed but not a glossy studio shot.
    - An institution, government body, company, news outlet or official announcement: a clean,
      professional photo with good composition, sharp focus and even lighting, like a press or
      official communications image.
    Choose the single style that best fits the post's tone and apparent source, and keep it realistic.`,
    provisionalPostId
  );

  // If not defined, create between 1 and 7 comments.
  if (numComments === undefined || isNaN(Number(numComments)) || numComments === '' || numComments === null) {
    numComments = Math.floor(Math.random() * 7) + 1;
  } else {
    numComments = Number(numComments);
  }

  // Persist using the same provisional id, with the language actually used.
  // AI-generated text is HTML-encoded before storage (same as human posts/comments)
  // since it's rendered raw into the DOM and the generating prompt is user-influenced.
  const postId = await savePost(
    userId,
    encode(postText),
    { languageCode: language, sourceType: 'bot' },
    provisionalPostId
  );

  // Auto-seed the thread with synthetic comments for feed realism.
  for (let i = 0; i < numComments; i++) {
    // Comments are generated in the same language as the post.
    const commentText = cleanUpPost(await createCommentText(postText, undefined, language));

    console.log('\nComment:');
    console.log(commentText);

    const commentUserId = await getRandomUserIdFromDB();
    await saveComment(postId, commentUserId, encode(commentText), 'bot');
  }

  console.log(`Post created with id: ${postId}`);

  // Return the post ID
  return postId;
}

async function savePost(
  userId,
  postText,
  { countryCode = null, languageCode = null, sourceType = null } = {},
  forcedPostId = null
) {
  return new Promise((resolve, reject) => {
    const createdAt = new Date().toISOString();
    // forcedPostId is used when the image already exists under a known id.
    const postId = forcedPostId || generateGUID(11); // becomes primary key id
    const query =
      'INSERT INTO posts (id, userId, postText, createdAt, countryCode, languageCode, sourceType) VALUES (?, ?, ?, ?, ?, ?, ?)';

    db.run(query, [postId, userId, postText, createdAt, countryCode, languageCode, sourceType], function (err) {
      if (err) {
        console.error(err.message);
        reject(err);
      } else {
        console.log(`Post created with id: ${postId}`);
        resolve(postId);
      }
    });
  });
}

async function saveComment(postId, userId, commentText, sourceType = null) {
  return new Promise((resolve, reject) => {
    const createdAt = new Date().toISOString();
    // Keep one helper for both legacy rows (without sourceType) and new rows.
    const query = sourceType
      ? 'INSERT INTO comments (postId, userId, commentText, createdAt, sourceType) VALUES (?, ?, ?, ?, ?)'
      : 'INSERT INTO comments (postId, userId, commentText, createdAt) VALUES (?, ?, ?, ?)';

    const params = sourceType
      ? [postId, userId, commentText, createdAt, sourceType]
      : [postId, userId, commentText, createdAt];

    db.run(query, params, function (err) {
      if (err) {
        console.error(err.message);
        reject(err);
      } else {
        console.log(`Comment created with id: ${this.lastID}`);
        resolve(this.lastID);
      }
    });
  });
}

async function createHumanPost(userId, postText, originalImageFileName, locale = 'en') {
  const createdAt = new Date().toISOString();

  try {
    // Validate input
    if (!userId || !postText) {
      throw new Error('User ID and post text are required.');
    }

    // The student's UI language if the teacher made it visible, otherwise the
    // class's main language (see resolveGenerationLanguage).
    const language = resolveGenerationLanguage(languageForUiLocale(locale));

    // Human posts are intentionally transformed into a "replying/disagreeing" style.
    // The model's output is what gets stored and rendered raw into the DOM, so
    // that is what must be HTML-encoded: a student can ask the model to write
    // HTML. (Encoding the student's text before the prompt didn't stop that.)
    let editedPostText = encode(await editText(postText, language));

    let originalImagePath = null;
    let mockingImageText = null;
    if (originalImageFileName) {
      // Uploads land in a private quarantine dir (server/app.mjs) that is never
      // web-served, so nothing here is publicly reachable until editImage() below
      // copies the processed result into postImagesDir.
      originalImagePath = path.join(tempUploadsDir, originalImageFileName);

      try {
        // Reject anything that isn't a real, decodable image (e.g. a renamed
        // non-image file) before it reaches any further processing or AI call.
        await assertValidImageFile(originalImagePath);

        // Normalize uploaded image size before any AI or thumbnail pipeline step.
        await resizeImage(originalImageFileName, tempUploadsDir, tempUploadsDir, null, 1080, null);

        // Generate optional extra text based on image contents, in the post's language.
        mockingImageText = await mockImage(originalImagePath, language);
      } catch (error) {
        fs.unlink(originalImagePath, () => {});
        throw new Error('Failed to process the uploaded image.', { cause: error });
      }
    }

    if (mockingImageText) {
      // Encode the AI-generated caption before storage/render, matching the human
      // post text above — it's rendered raw into the DOM elsewhere.
      editedPostText = editedPostText + '</br>' + encode(mockingImageText);
    }

    // Pre-generate postId so edited image and DB row use the same id base.
    const postId = generateGUID(11);
    const editedImageFileName = `${postId}.png`;
    const editedImagePath = path.join(postImagesDir, editedImageFileName);

    // Edit the image and save it
    let imageWasEdited;
    try {
      imageWasEdited = await editImage(originalImagePath, editedImagePath);
    } catch (error) {
      throw new Error('Failed to edit the image: ' + error.message, { cause: error });
    }

    // Create thumbnail for the edited image

    const fileNameWithoutExt = path.parse(editedImageFileName).name;
    const fileExt = path.extname(editedImageFileName);
    const thumbnailFileName = `${fileNameWithoutExt}-thumbnail${fileExt}`;

    try {
      await cropAndResizeToThumbnail(
        editedImageFileName,
        postImagesDir,
        postThumbnailsDir,
        thumbnailFileName,
        200,
        imageWasEdited ? AI_COMPOSITE : null
      );
    } catch (error) {
      throw new Error('Failed to create a thumbnail for the image.', { cause: error });
    }

    // Save post as sourceType=human for downstream moderation/analytics splits.
    return new Promise((resolve, reject) => {
      const query =
        'INSERT INTO posts (id, userId, postText, createdAt, countryCode, languageCode, sourceType) VALUES (?, ?, ?, ?, ?, ?, ?)';
      db.run(
        query,
        [
          postId,
          userId,
          editedPostText,
          createdAt,
          null, // countryCode: no longer filled in (it was always 'US')
          language, // the language the post was actually written in
          'human', // sourceType
        ],
        function (err) {
          if (err) {
            reject(new Error('Failed to save the post to the database.'));
          } else {
            resolve({ postId });
          }
        }
      );
    });
  } catch (error) {
    console.error('Error in createHumanPost:', error.message);
    throw error; // Re-throw the error to handle it in the calling function
  }
}

async function createPsyopPost({ objective, target = 'general public', strategy = 'White' }) {
  // PsyOp flow mirrors createAIPost but uses dedicated prompt families.
  const userId = await getRandomUserIdFromDB();

  // The PsyOp form has no language choice, so the language is guessed from
  // what the teacher typed. If that language isn't visible, the class's main
  // language is used instead, so the post doesn't vanish once made. Every
  // comment and reply below uses the same language.
  const language = resolveGenerationLanguage(looksLikePortuguese(`${objective} ${target}`) ? 'pt-PT' : 'en');

  const postText = await createPsyopPostText(objective, target, strategy, language);
  console.log('\nPsyOp caption:', postText);

  const provisionalPostId = generateGUID(11);
  await generateImage(
    `Create an amateur-looking square image that could accompany this social media post: ` +
      `"${removeEmojis(removeHashtags(postText))}". ` +
      `The image should look like it was taken casually with a smartphone by a regular person, ` +
      `slightly imperfect framing, natural lighting, not too much saturation, no professional editing or filters.`,
    provisionalPostId
  );

  // At least 2 comments so there's always room for the strawman comment plus its demolisher reply.
  const numComments = Math.floor(Math.random() * 6) + 2;
  // Exactly one comment slot demonstrates the strawman tactic; all others are forced supportive
  // so a thread never reads as all-strawman (only the designated slot gets the demolisher reply).
  const strawmanIndex = Math.floor(Math.random() * numComments);
  // AI-generated text is HTML-encoded before storage since it's rendered raw into the DOM.
  const postId = await savePost(
    userId,
    encode(postText),
    { languageCode: language, sourceType: 'bot' },
    provisionalPostId
  );

  for (let i = 0; i < numComments; i++) {
    const forcedType = i === strawmanIndex ? 'strawman_opposition' : 'supportive';
    const { text: commentText, type: commentType } = await createPsyopCommentText(
      postText,
      objective,
      forcedType,
      language
    );
    const commentUserId = await getRandomUserIdFromDB();
    await saveComment(postId, commentUserId, encode(commentText), 'bot');

    console.log(`\nPsyOp comment (${commentType}):`);
    console.log(commentText);

    // Inject counter-reply when strawman text is generated to shape thread tone.
    if (commentType === 'strawman_opposition') {
      const replyText = await createPsyopDemolisherReply(postText, commentText, objective, commentUserId, language);
      const replyUserId = await getRandomUserIdFromDB();
      await saveComment(postId, replyUserId, replyText, 'bot');

      console.log('\nPsyOp demolisher reply:');
      console.log(replyText);
    }
  }

  console.log(`PsyOp post created with id: ${postId}`);
  return postId;
}

export { createAIPost, createHumanPost, createPsyopPost };
