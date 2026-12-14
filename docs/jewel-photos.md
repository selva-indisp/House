# Jewel photos

Jewel photos live in Vercel Blob, not in Contentful. The bff finds them and sends their full
addresses, and the website loads them from there.

## Where a photo goes

```
<category slug>/<jewel slug>/<number>.png
necklaces/everly-butterfly-hearts-necklace/1.png
```

- Both slugs are the ones in Contentful. A jewel without a slug uses its Contentful entry ID.
- `1.png` is the main photo, and the rest follow in number order. Files with any other name are
  ignored, such as `01.png`, `1.jpg` or `front.png`.
- A jewel without photos shows the website's default artwork.

Changing a jewel's slug or category in Contentful leaves its photos behind in the old folder. Blob
can't rename folders, so copy the files to the new one.

## Uploading

1. Use a real PNG, portrait (3:4 or 4:5), at most 2000 px wide. Convert other formats; don't just
   rename them.
2. Copy `BLOB_READ_WRITE_TOKEN` from `bff/.env` into your shell, then run:

   ```bash
   vercel blob put photo.png --access public --pathname necklaces/<jewel slug>/1.png
   ```

   Add `--force` to replace a photo. Its address changes by itself, so nobody keeps seeing the old one.
3. Show the change now, instead of within the hour. Run this in a folder linked to the `house-bff`
   project (`vercel link`):

   ```bash
   vercel cache invalidate --tag house-jewel-photos
   ```

   On your own computer, restart the bff instead.

## Limits

The Hobby plan includes 1 GB of photos, 10 GB of downloads and 2,000 uploads and listings a month.
Above a limit, Vercel blocks the store for up to 30 days. The bff lists the store at most about 750
times a month. Opening the file browser on Vercel counts as a listing too.

The store must be public, because the website loads photos straight from it. A store can't be
switched between private and public after it is created.
