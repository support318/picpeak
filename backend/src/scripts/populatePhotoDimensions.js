/**
 * Script to populate width and height for all existing photos
 * Run with: node src/scripts/populatePhotoDimensions.js
 */

const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;

// Database setup
const knex = require('knex');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const db = knex({
  client: 'pg',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'picpeak',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'picpeak'
  }
});

const getStoragePath = () => process.env.STORAGE_PATH || path.join(__dirname, '../../../storage');

async function getImageDimensions(imagePath) {
  try {
    const metadata = await sharp(imagePath).metadata();
    if (metadata.width && metadata.height) {
      return {
        width: metadata.width,
        height: metadata.height
      };
    }
    return null;
  } catch (error) {
    console.error(`Failed to extract dimensions for ${imagePath}: ${error.message}`);
    return null;
  }
}

async function resolvePhotoPath(photo, event) {
  const storagePath = getStoragePath();

  // Try different path patterns
  const possiblePaths = [
    // Standard managed path
    path.join(storagePath, 'events/active', photo.path),
    // Direct path
    path.join(storagePath, photo.path),
    // R2 URL - skip these for now, they need different handling
  ];

  // If it has r2_url, it's a CDN photo - we can't get dimensions locally
  if (photo.r2_url) {
    return null;
  }

  for (const testPath of possiblePaths) {
    try {
      await fs.access(testPath);
      return testPath;
    } catch (e) {
      // Try next path
    }
  }

  return null;
}

async function main() {
  console.log('=== Photo Dimensions Population Script ===\n');
  console.log(`Storage path: ${getStoragePath()}`);

  try {
    // Get all photos without dimensions
    const photos = await db('photos')
      .whereNull('width')
      .orWhereNull('height')
      .select('id', 'filename', 'path', 'event_id', 'r2_url');

    console.log(`Found ${photos.length} photos without dimensions\n`);

    if (photos.length === 0) {
      console.log('All photos already have dimensions!');
      await db.destroy();
      return;
    }

    // Get all events for path resolution
    const events = await db('events').select('id', 'slug');
    const eventMap = new Map(events.map(e => [e.id, e]));

    let updated = 0;
    let skipped = 0;
    let errors = 0;

    // Process in batches
    const BATCH_SIZE = 50;

    for (let i = 0; i < photos.length; i += BATCH_SIZE) {
      const batch = photos.slice(i, i + BATCH_SIZE);
      console.log(`Processing batch ${Math.floor(i / BATCH_SIZE) + 1} of ${Math.ceil(photos.length / BATCH_SIZE)}...`);

      const updatePromises = batch.map(async (photo) => {
        const event = eventMap.get(photo.event_id);
        if (!event) {
          console.log(`  [SKIP] Photo ${photo.id}: Event ${photo.event_id} not found`);
          skipped++;
          return;
        }

        const filePath = await resolvePhotoPath(photo, event);

        if (!filePath) {
          if (photo.r2_url) {
            console.log(`  [SKIP] Photo ${photo.id}: CDN photo (r2_url)`);
          } else {
            console.log(`  [ERROR] Photo ${photo.id}: File not found - ${photo.path}`);
            errors++;
          }
          skipped++;
          return;
        }

        const dimensions = await getImageDimensions(filePath);

        if (dimensions) {
          await db('photos')
            .where({ id: photo.id })
            .update({
              width: dimensions.width,
              height: dimensions.height
            });
          console.log(`  [OK] Photo ${photo.id}: ${dimensions.width}x${dimensions.height}`);
          updated++;
        } else {
          console.log(`  [ERROR] Photo ${photo.id}: Could not extract dimensions`);
          errors++;
        }
      });

      await Promise.all(updatePromises);
    }

    console.log('\n=== Summary ===');
    console.log(`Updated: ${updated}`);
    console.log(`Skipped: ${skipped}`);
    console.log(`Errors: ${errors}`);
    console.log(`Total: ${photos.length}`);

  } catch (error) {
    console.error('Script failed:', error);
  } finally {
    await db.destroy();
  }
}

main();
