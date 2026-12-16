function t(key, fallback) {
  return window.NexyI18n ? window.NexyI18n.t(key, fallback) : fallback;
}

async function loadPostsWithDeleteButtons() {
  try {
    // Admin dashboard fetches a large list to render all removable post thumbnails.
    const response = await fetch(`/posts?search=${encodeURIComponent('')}&limit=1000`);
    const data = await response.json();
    const postsContainer = document.getElementById('posts');
    postsContainer.innerHTML = '';

    data.posts.forEach((post) => {
      if (post.imageFileName) {
        // Convert <id>.png to <id>-thumbnail.png to match server thumbnail naming.
        const fileNameWithoutExt = post.imageFileName.split('.').slice(0, -1).join('.');
        const fileExt = post.imageFileName.split('.').pop();
        const thumbnailFileName = `${fileNameWithoutExt}-thumbnail.${fileExt}`;

        const postElement = document.createElement('div');
        postElement.className = 'post-thumbnail';
        // The thumbnail links to the post, so the teacher can read it before deleting it
        // and delete single comments there. A real link also works with the keyboard and Ctrl+click.
        // If the image is missing, the link falls back to its text, so the post can still be opened.
        postElement.innerHTML = `
            <a href="/post.html?id=${encodeURIComponent(post.id)}" class="post-thumbnail-link">
              <img
                src="/thumbnails/post_images/${thumbnailFileName}"
                alt="${t('managePosts.openPost', 'Open post')}"
                data-i18n-alt="managePosts.openPost"
                class="thumbnail-image"
                onerror="this.replaceWith(this.alt)"
              >
            </a>
            <button class="delete-post-button" onclick="deletePost('${post.id}')" data-i18n="managePosts.delete">${t('managePosts.delete', 'Delete')}</button>
          `;
        postsContainer.appendChild(postElement);
      }
    });
  } catch (error) {
    console.error('Error loading posts:', error);
  }
}

async function deletePost(postId) {
  if (
    !confirm(t('managePosts.confirmDelete', 'Are you sure you want to delete this post? This action cannot be undone.'))
  ) {
    return;
  }

  try {
    // Admin delete API: DELETE /posts/:postId
    const response = await fetch(`/posts/${postId}`, {
      method: 'DELETE',
    });

    if (response.ok) {
      // Reload list to reflect DB + filesystem deletion performed by server.
      loadPostsWithDeleteButtons(); // Reload the posts after deletion
    } else {
      throw new Error('Failed to delete post');
    }
  } catch (error) {
    console.error('Error deleting post:', error);
    alert(t('managePosts.deleteFailed', 'Failed to delete post. Please try again.'));
  }
}

loadPostsWithDeleteButtons();
