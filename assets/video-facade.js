// Swap a video preview for its player only when it is played, so the page never holds
// dozens of players in memory at once. Links in the preview (title, channel, "Watch on")
// still open the provider's site, as they do in the real player; the preview's other
// controls start the video.
document.addEventListener("click", function (event) {
    var start = event.target.closest && event.target.closest(".video-facade__start, .video-facade [data-facade-play]");
    var facade = start && start.closest(".video-facade[data-embed]");
    if (!facade || event.ctrlKey || event.metaKey || event.shiftKey || event.button > 0) {
        return;
    }
    event.preventDefault();

    var iframe = document.createElement("iframe");
    iframe.className = "elementor-video-iframe";
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.title = facade.getAttribute("data-title");
    iframe.src = facade.getAttribute("data-embed");
    facade.replaceWith(iframe);
    iframe.focus();
});
