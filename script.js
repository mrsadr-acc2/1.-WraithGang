
document.addEventListener("DOMContentLoaded", () => {
  const client = supabaseClient;

  const $ = (id) => document.getElementById(id);

  const BUCKET = "wraithgang-images";

  function message(text, error = false) {
    const el = $("message");
    if (!el) return;
    el.textContent = text;
    el.style.color = error ? "#ff6666" : "#e34b4b";
  }

  function safeText(tag, value, className) {
    const el = document.createElement(tag);
    el.textContent = value ?? "";
    if (className) el.className = className;
    return el;
  }

  function formatDate(value) {
    if (!value) return "DATE UNKNOWN";
    return new Date(value + "T00:00:00").toLocaleDateString();
  }

  function publicImage(path) {
    return client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  function makeButton(text, callback, className = "secondary-btn") {
    const button = safeText("button", text, className);
    button.type = "button";
    button.addEventListener("click", callback);
    return button;
  }

  // ADMIN MODAL

  $("adminOpen")?.addEventListener("click", () => {
    $("adminModal")?.classList.add("active");
  });

  $("adminClose")?.addEventListener("click", () => {
    $("adminModal")?.classList.remove("active");
  });

  $("adminModal")?.addEventListener("click", (event) => {
    if (event.target.id === "adminModal") {
      $("adminModal").classList.remove("active");
    }
  });

  // AUTHENTICATION

  function showDashboard(session) {
    const loggedIn = !!session;

    $("loginForm").classList.toggle("hidden", loggedIn);
    $("dashboard").classList.toggle("hidden", !loggedIn);

    if (loggedIn) {
      loadMembers();
      loadHistory();
    }
  }

  $("loginButton")?.addEventListener("click", async () => {
    const email = $("email").value.trim();
    const password = $("password").value;

    if (!email || !password) {
      message("Enter your email and password.", true);
      return;
    }

    $("loginButton").disabled = true;
    message("Signing in...");

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      showDashboard(data.session);
      message("Welcome Admin!");
    } catch (error) {
      message(error.message, true);
    } finally {
      $("loginButton").disabled = false;
    }
  });

  $("logoutButton")?.addEventListener("click", async () => {
    const { error } = await client.auth.signOut();

    if (error) {
      message(error.message, true);
      return;
    }

    showDashboard(null);
    message("Logged out.");
  });

  // MEMBERS

  async function loadMembers() {
    const { data, error } = await client
      .from("members")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      message("Members: " + error.message, true);
      return;
    }

    const list = $("membersList");
    const adminList = $("adminMembers");

    list.replaceChildren();
    adminList.replaceChildren();

    let kills = 0;
    let deaths = 0;

    data.forEach((member) => {
      kills += Number(member.kills) || 0;
      deaths += Number(member.deaths) || 0;

      const card = document.createElement("article");
      card.className = "member-card";
      card.append(
        safeText("h3", member.username),
        safeText("p", member.rank || "Member"),
        safeText("p", "Kills: " + (member.kills || 0)),
        safeText("p", "Deaths: " + (member.deaths || 0))
      );
      list.append(card);

      const row = document.createElement("div");
      row.append(
        safeText("strong", member.username + " — " + member.rank + " "),
        makeButton("Delete", () => deleteMember(member.id))
      );
      adminList.append(row);
    });

    $("memberCount").textContent = data.length;
    $("totalKills").textContent = kills;
    $("totalDeaths").textContent = deaths;

    if (data.length === 0) {
      list.append(safeText("p", "No members yet.", "loading"));
    }
  }

  $("addMember")?.addEventListener("click", async () => {
    const username = $("username").value.trim();
    const rank = $("rank").value.trim() || "Member";
    const kills = Number($("kills").value) || 0;
    const deaths = Number($("deaths").value) || 0;

    if (!username) {
      message("Enter a player username.", true);
      return;
    }

    const { error } = await client.from("members").insert([{
      username,
      rank,
      kills,
      deaths
    }]);

    if (error) {
      message(error.message, true);
      return;
    }

    $("username").value = "";
    $("kills").value = "0";
    $("deaths").value = "0";

    message("Member added successfully.");
    loadMembers();
  });

  async function deleteMember(id) {
    if (!confirm("Delete this member?")) return;

    const { error } = await client
      .from("members")
      .delete()
      .eq("id", id);

    if (error) {
      message(error.message, true);
      return;
    }

    message("Member deleted.");
    loadMembers();
  }

  // GALLERY

  async function loadGallery() {
    const gallery = $("galleryList");
    gallery.replaceChildren();

    const { data, error } = await client.storage
      .from(BUCKET)
      .list("", {
        limit: 100,
        sortBy: { column: "created_at", order: "desc" }
      });

    if (error) {
      gallery.append(safeText("p", error.message, "loading"));
      return;
    }

    const files = (data || []).filter(file =>
      file.name &&
      file.name !== ".emptyFolderPlaceholder" &&
      !file.id?.endsWith("/")
    );

    for (const file of files) {
      const path = file.name;
      const url = publicImage(path);

      const image = document.createElement("img");
      image.src = url;
      image.alt = "WraithGang gallery image";
      image.loading = "lazy";

      gallery.append(image);
    }

    if (!files.length) {
      gallery.append(safeText("p", "No images uploaded yet.", "loading"));
    }
  }

  $("uploadImage")?.addEventListener("click", async () => {
    const files = Array.from($("imageFile").files || []);

    if (!files.length) {
      message("Choose at least one image.", true);
      return;
    }

    if (files.length > 10) {
      message("Maximum 10 images at a time.", true);
      return;
    }

    const button = $("uploadImage");
    button.disabled = true;

    let uploaded = 0;

    try {
      for (const file of files) {
        if (!file.type.startsWith("image/")) {
          throw new Error("Only image files are allowed.");
        }

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = "gallery/" + Date.now() + "_" + uploaded + "_" + safeName;

        const { error } = await client.storage
          .from(BUCKET)
          .upload(path, file);

        if (error) throw error;

        uploaded++;
        $("uploadProgress").textContent =
          uploaded + " / " + files.length + " uploaded";
      }

      $("imageFile").value = "";
      message("Gallery upload complete.");
      await loadGallery();

    } catch (error) {
      message(error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  // HISTORY

  async function loadHistory() {
    const publicList = $("historyList");
    const adminList = $("adminHistory");

    publicList.replaceChildren();
    adminList.replaceChildren();

    const { data, error } = await client
      .from("history")
      .select("*")
      .order("event_date", { ascending: false, nullsFirst: false });

    if (error) {
      message("History: " + error.message, true);
      return;
    }

    data.forEach((item) => {
      const card = document.createElement("article");
      card.className = "history-card";

      card.append(
        safeText("span", item.category || "Event", "history-category"),
        safeText("h3", item.title),
        safeText("span", formatDate(item.event_date), "history-date"),
        safeText("p", item.description)
      );

      if (item.image_url) {
        const image = document.createElement("img");
        image.src = item.image_url;
        image.alt = item.title || "History image";
        image.loading = "lazy";
        card.append(image);
      }

      publicList.append(card);

      const row = document.createElement("div");
      row.append(
        safeText("strong", item.title + " "),
        makeButton("Edit", () => editHistory(item)),
        makeButton("Delete", () => deleteHistory(item.id))
      );

      adminList.append(row);
    });

    if (!data.length) {
      publicList.append(
        safeText("p", "No history events yet.", "loading")
      );
    }
  }

  $("addHistory")?.addEventListener("click", async () => {
    const title = $("historyTitle").value.trim();
    const category = $("historyCategory").value;
    const eventDate = $("historyDate").value || null;
    const description = $("historyDescription").value.trim();
    const imageFile = $("historyImage").files[0];

    if (!title || !description) {
      message("Title and description are required.", true);
      return;
    }

    const button = $("addHistory");
    button.disabled = true;

    try {
      let imageUrl = null;

      if (imageFile) {
        if (!imageFile.type.startsWith("image/")) {
          throw new Error("Choose a valid image.");
        }

        const safeName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = "history/" + Date.now() + "_" + safeName;

        const { error: uploadError } = await client.storage
          .from(BUCKET)
          .upload(path, imageFile);

        if (uploadError) throw uploadError;

        imageUrl = publicImage(path);
      }

      const { error } = await client.from("history").insert([{
        title,
        category,
        event_date: eventDate,
        description,
        image_url: imageUrl
      }]);

      if (error) throw error;

      $("historyTitle").value = "";
      $("historyDescription").value = "";
      $("historyDate").value = "";
      $("historyImage").value = "";

      message("History event added.");
      await loadHistory();

    } catch (error) {
      message(error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  async function editHistory(item) {
    const title = prompt("Event title:", item.title);
    if (title === null) return;

    const description = prompt("Description:", item.description);
    if (description === null) return;

    const category = prompt("Category:", item.category || "Event");
    if (category === null) return;

    const eventDate = prompt(
      "Date (YYYY-MM-DD), leave empty for unknown:",
      item.event_date || ""
    );

    if (eventDate === null) return;

    const { error } = await client
      .from("history")
      .update({
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        event_date: eventDate.trim() || null
      })
      .eq("id", item.id);

    if (error) {
      message(error.message, true);
      return;
    }

    message("History updated.");
    loadHistory();
  }

  async function deleteHistory(id) {
    if (!confirm("Delete this history event?")) return;

    const { error } = await client
      .from("history")
      .delete()
      .eq("id", id);

    if (error) {
      message(error.message, true);
      return;
    }

    message("History event deleted.");
    loadHistory();
  }

  // INITIAL LOAD

  async function initialize() {
    await Promise.all([
      loadMembers(),
      loadGallery(),
      loadHistory()
    ]);

    const { data, error } = await client.auth.getSession();

    if (error) {
      message(error.message, true);
      return;
    }

    showDashboard(data.session);
  }

  if (!client) {
    message("Supabase connection not found. Check supabase.js.", true);
    return;
  }

  client.auth.onAuthStateChange((_event, session) => {
    showDashboard(session);
  });

  initialize();
});
