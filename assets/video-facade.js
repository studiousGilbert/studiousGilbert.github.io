// Swap a video preview for its player only when it is tapped, so the page never holds
// dozens of players in memory at once.
document.addEventListener("click", function (event) {
    var facade = event.target.closest && event.target.closest(".video-facade[data-embed]");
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
